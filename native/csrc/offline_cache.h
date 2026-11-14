/* One explicit user-requested download, remuxed without decoding. No shell. */
#include <sys/stat.h>
#include <sys/statvfs.h>
#include <sys/file.h>
#include <ctype.h>
#include <dirent.h>
static pid_t cache_pid;
static char cache_tmp[256],cache_final[256];
static int cache_done,cache_failed;
static char cache_progress[256];
static unsigned long long cache_birth(pid_t pid){char p[64],line[2048];snprintf(p,sizeof(p),"/proc/%d/stat",pid);FILE*f=fopen(p,"r");if(!f)return 0;char*got=fgets(line,sizeof(line),f);fclose(f);if(!got)return 0;char*q=strrchr(line,')');if(!q)return 0;q+=2;for(int field=3;field<22;field++){q=strchr(q,' ');if(!q)return 0;q++;}return strtoull(q,NULL,10);}

static int cache_id_valid(const char *id){if(!id||strlen(id)!=12||strncmp(id,"BV",2))return 0;for(int i=2;i<12;i++)if(!isalnum((unsigned char)id[i]))return 0;return 1;}
static int cache_locked(const char *id){char path[256];snprintf(path,sizeof(path),"/userdisk/penbili-cache/%s.lock",id);int fd=open(path,O_CREAT|O_RDWR|O_NOFOLLOW,0600);if(fd<0)return 1;int busy=flock(fd,LOCK_EX|LOCK_NB)!=0;close(fd);return busy;}
static JSValue js_cacheStorage(JSContext *ctx,JSValueConst t,int n,JSValueConst *a){
 (void)t;(void)n;(void)a;JSValue r=JS_NewObject(ctx);struct statvfs fs;int ok=!statvfs("/userdisk",&fs);mk_bool(ctx,"ok",ok,r);if(ok)JS_SetPropertyStr(ctx,r,"freeBytes",JS_NewFloat64(ctx,(double)fs.f_bavail*fs.f_frsize));
 JSValue items=JS_NewArray(ctx);double bytes=0;int count=0;DIR*d=opendir("/userdisk/penbili-cache");if(d){struct dirent*e;while((e=readdir(d))){if(strlen(e->d_name)!=16||strcmp(e->d_name+12,".mp4"))continue;char id[13];memcpy(id,e->d_name,12);id[12]=0;if(!cache_id_valid(id))continue;char p[256];struct stat st;snprintf(p,sizeof(p),"/userdisk/penbili-cache/%s.mp4",id);if(!lstat(p,&st)&&S_ISREG(st.st_mode)){bytes+=st.st_size;JSValue item=JS_NewObject(ctx);mk_str(ctx,"bvid",id,item);mk_str(ctx,"localPath",p,item);JS_SetPropertyStr(ctx,item,"bytes",JS_NewFloat64(ctx,(double)st.st_size));JS_SetPropertyUint32(ctx,items,count++,item);}}closedir(d);}JS_SetPropertyStr(ctx,r,"bytes",JS_NewFloat64(ctx,bytes));mk_int(ctx,"count",count,r);JS_SetPropertyStr(ctx,r,"items",items);return r;
}
static JSValue js_cacheInspect(JSContext *ctx,JSValueConst t,int n,JSValueConst *a){
 (void)t;JSValue r=JS_NewObject(ctx);mk_bool(ctx,"ok",0,r);if(n<1)return r;const char *id=JS_ToCString(ctx,a[0]);
 if(cache_id_valid(id)){
  char path[256];struct stat st;snprintf(path,sizeof(path),"/userdisk/penbili-cache/%s.mp4",id);
  int done=lstat(path,&st)==0&&S_ISREG(st.st_mode)&&st.st_size>0;mk_bool(ctx,"done",done,r);mk_str(ctx,"path",done?path:NULL,r);
  int running=cache_locked(id);mk_bool(ctx,"running",running,r);
  if(!done){snprintf(path,sizeof(path),"/userdisk/penbili-cache/%s.part.mp4",id);if(lstat(path,&st)||!S_ISREG(st.st_mode))st.st_size=0;}
  JS_SetPropertyStr(ctx,r,"bytes",JS_NewFloat64(ctx,(double)st.st_size));
  snprintf(path,sizeof(path),"/userdisk/penbili-cache/%s.progress",id);FILE *f=fopen(path,"r");long long us=0;if(f){char line[256];while(fgets(line,sizeof(line),f)){long long v;if(sscanf(line,"out_time_us=%lld",&v)==1)us=v;}fclose(f);}JS_SetPropertyStr(ctx,r,"downloadedMs",JS_NewFloat64(ctx,(double)us/1000));
  struct statvfs fs;if(!statvfs("/userdisk/penbili-cache",&fs))JS_SetPropertyStr(ctx,r,"freeBytes",JS_NewFloat64(ctx,(double)fs.f_bavail*fs.f_frsize));mk_bool(ctx,"ok",1,r);
 }
 if(id)JS_FreeCString(ctx,id);return r;
}
static JSValue js_cacheDelete(JSContext *ctx,JSValueConst t,int n,JSValueConst *a){
 (void)t;JSValue r=JS_NewObject(ctx);mk_bool(ctx,"ok",0,r);if(n<1)return r;const char *id=JS_ToCString(ctx,a[0]);
 int guard=-1;if(cache_id_valid(id)){char p[256];snprintf(p,sizeof(p),"/userdisk/penbili-cache/%s.lock",id);guard=open(p,O_CREAT|O_RDWR|O_NOFOLLOW,0600);if(guard>=0&&flock(guard,LOCK_EX|LOCK_NB)){close(guard);guard=-1;}}
 if(guard>=0){const char *ext[]={".mp4",".part.mp4",".progress"};int ok=1;for(int i=0;i<3;i++){char p[256];struct stat st;snprintf(p,sizeof(p),"/userdisk/penbili-cache/%s%s",id,ext[i]);if(!lstat(p,&st)){if(!S_ISREG(st.st_mode)||unlink(p))ok=0;}else if(errno!=ENOENT)ok=0;}mk_bool(ctx,"ok",ok,r);}else mk_str(ctx,"error","下载中或标识不合法，不能删除",r);
 if(guard>=0)close(guard);if(id)JS_FreeCString(ctx,id);return r;
}
static JSValue js_cacheCancel(JSContext *ctx,JSValueConst t,int n,JSValueConst *a){
    (void)t;JSValue r=JS_NewObject(ctx);pid_t pid=cache_pid;char id[32]={0};unsigned long long born=0;
    FILE*f=fopen("/userdisk/penbili-cache/.active","r");if(f){int v=0;if(fscanf(f,"%31s %d %llu",id,&v,&born)==3)pid=v;fclose(f);}
    const char *want=n>0?JS_ToCString(ctx,a[0]):NULL;
    int match=!want||!strcmp(want,id);int live=pid>0&&born&&cache_birth(pid)==born&&getpgid(pid)==pid;
    int ok=match&&(!live||kill(-pid,SIGTERM)==0);
    if(ok&&cache_pid>0){kill_child(&cache_pid);if(cache_tmp[0])unlink(cache_tmp);}
    if(want)JS_FreeCString(ctx,want);cache_done=0;cache_failed=0;mk_bool(ctx,"ok",ok,r);if(!ok)mk_str(ctx,"error","无法取消该任务，请等待下载结束",r);return r;
}
static JSValue js_cacheStart(JSContext *ctx,JSValueConst t,int argc,JSValueConst *a){
    (void)t;JSValue r=JS_NewObject(ctx);mk_bool(ctx,"ok",0,r);
    if(argc<5||cache_pid>0){mk_str(ctx,"error","下载任务忙或参数不足",r);return r;}
    const char *v=JS_ToCString(ctx,a[0]),*audio=JS_ToCString(ctx,a[1]),*id=JS_ToCString(ctx,a[2]),*ua=JS_ToCString(ctx,a[3]),*ref=JS_ToCString(ctx,a[4]);
    int valid=v&&audio&&id&&ua&&ref&&strlen(id)==12&&!strncmp(id,"BV",2)&&!strncmp(v,"https://",8)&&!strstr(v,"..")&&strlen(v)<1024&&valid_user_agent(ua)&&valid_referer(ref);
    for(int i=2;valid&&i<12;i++)if(!((id[i]>='0'&&id[i]<='9')||(id[i]>='A'&&id[i]<='Z')||(id[i]>='a'&&id[i]<='z')))valid=0;
    if(audio&&audio[0]&&(strncmp(audio,"https://",8)||strstr(audio,"..")||strlen(audio)>=1024))valid=0;
    if(valid){
      mkdir("/userdisk/penbili-cache",0700);
      snprintf(cache_final,sizeof(cache_final),"/userdisk/penbili-cache/%s.mp4",id);
      snprintf(cache_tmp,sizeof(cache_tmp),"/userdisk/penbili-cache/%s.part.mp4",id);
      if(access(cache_final,F_OK)==0){mk_str(ctx,"error","已缓存，请先在缓存管理中删除后再下载",r);goto cache_cleanup;}
      int globalfd=open("/userdisk/penbili-cache/.download.lock",O_CREAT|O_RDWR|O_NOFOLLOW,0600);
      if(globalfd<0||flock(globalfd,LOCK_EX|LOCK_NB)){if(globalfd>=0)close(globalfd);mk_str(ctx,"error","已有下载任务运行中",r);goto cache_cleanup;}
      char lockpath[256];snprintf(lockpath,sizeof(lockpath),"/userdisk/penbili-cache/%s.lock",id);
      int lockfd=open(lockpath,O_CREAT|O_RDWR|O_NOFOLLOW,0600);
      if(lockfd<0||flock(lockfd,LOCK_EX|LOCK_NB)){if(lockfd>=0)close(lockfd);close(globalfd);mk_str(ctx,"error","该视频已有下载任务",r);goto cache_cleanup;}
      if(access(cache_final,F_OK)==0){close(lockfd);close(globalfd);mk_str(ctx,"error","该视频已完成缓存",r);goto cache_cleanup;}
      struct statvfs space;if(statvfs("/userdisk/penbili-cache",&space)||((double)space.f_bavail*space.f_frsize)<64*1024*1024){close(lockfd);close(globalfd);mk_str(ctx,"error","可用空间不足64MB",r);goto cache_cleanup;}
      unlink(cache_tmp);
      snprintf(cache_progress,sizeof(cache_progress),"/userdisk/penbili-cache/%s.progress",id);unlink(cache_progress);
      cache_pid=fork();
      if(cache_pid==0){
        signal(SIGCHLD,SIG_DFL);signal(SIGTERM,SIG_DFL);signal(SIGINT,SIG_DFL);setpgid(0,0);
        for(int fd=3;fd<1024;fd++)if(fd!=lockfd&&fd!=globalfd)close(fd);
        /* Supervisor owns publication and the lock even without UI polling. */
        pid_t transfer=fork();
        if(transfer!=0){int st=0;pid_t got;do{got=waitpid(transfer,&st,0);}while(got<0&&errno==EINTR);int ok=transfer>0&&got==transfer&&WIFEXITED(st)&&WEXITSTATUS(st)==0&&rename(cache_tmp,cache_final)==0;if(!ok)unlink(cache_tmp);close(lockfd);_exit(ok?0:1);}
        close(lockfd);close(globalfd);
        int fd=open("/tmp/penbili-download.log",O_WRONLY|O_CREAT|O_TRUNC,0600);if(fd>=0){dup2(fd,2);close(fd);}
        char hdr[544];snprintf(hdr,sizeof(hdr),"Referer: %s\r\n",ref);
        char *argv[48];int i=0;
        argv[i++]="ffmpeg";argv[i++]="-nostdin";argv[i++]="-v";argv[i++]="error";argv[i++]="-y";
        argv[i++]="-rw_timeout";argv[i++]="15000000";argv[i++]="-user_agent";argv[i++]=(char*)ua;argv[i++]="-headers";argv[i++]=hdr;argv[i++]="-i";argv[i++]=(char*)v;
        if(audio[0]){argv[i++]="-rw_timeout";argv[i++]="15000000";argv[i++]="-user_agent";argv[i++]=(char*)ua;argv[i++]="-headers";argv[i++]=hdr;argv[i++]="-i";argv[i++]=(char*)audio;}
        argv[i++]="-progress";argv[i++]=cache_progress;argv[i++]="-nostats";
        argv[i++]="-map";argv[i++]="0:v:0";argv[i++]="-map";argv[i++]=audio[0]?"1:a:0":"0:a:0?";
        argv[i++]="-c";argv[i++]="copy";argv[i++]="-movflags";argv[i++]="+faststart";argv[i++]=cache_tmp;argv[i]=NULL;
        execv(FFMPEG_PATH,argv);_exit(127);
      }
      if(cache_pid>0){setpgid(cache_pid,cache_pid);FILE*f=fopen("/userdisk/penbili-cache/.active","w");if(f){fprintf(f,"%s %d %llu\n",id,cache_pid,cache_birth(cache_pid));fclose(f);}}
      close(lockfd);close(globalfd);
      cache_done=0;cache_failed=cache_pid<0;mk_bool(ctx,"ok",cache_pid>0,r);
    }else mk_str(ctx,"error","下载地址或标识不合法",r);
cache_cleanup:
    if(v)JS_FreeCString(ctx,v);if(audio)JS_FreeCString(ctx,audio);if(id)JS_FreeCString(ctx,id);if(ua)JS_FreeCString(ctx,ua);if(ref)JS_FreeCString(ctx,ref);return r;
}
static JSValue js_cacheStatus(JSContext *ctx,JSValueConst t,int n,JSValueConst *a){
    (void)t;(void)n;(void)a;
    if(cache_pid>0){int st=0;pid_t p=waitpid(cache_pid,&st,WNOHANG);if(p==cache_pid||(p<0&&errno==ECHILD&&kill(cache_pid,0)<0&&errno==ESRCH)){cache_pid=0;cache_done=WIFEXITED(st)&&WEXITSTATUS(st)==0&&access(cache_final,F_OK)==0;cache_failed=!cache_done;if(cache_failed)unlink(cache_tmp);}}
    struct stat st;long kb=stat(cache_pid>0?cache_tmp:cache_final,&st)==0?st.st_size/1024:0;
    JSValue r=JS_NewObject(ctx);mk_bool(ctx,"ok",!cache_failed,r);mk_bool(ctx,"done",cache_done,r);mk_bool(ctx,"running",cache_pid>0,r);mk_int(ctx,"kilobytes",kb,r);mk_str(ctx,"path",cache_done?cache_final:NULL,r);return r;
}
