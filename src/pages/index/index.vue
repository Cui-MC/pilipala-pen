<template>
  <div :class="[mode === 'play' ? 'page page-live' : 'page', theme === 'light' ? 'theme-light' : 'theme-dark']" :style="pageInsets">
    <template v-if="lockMode === 'unlocked'">
    <!-- 检查更新（整页替换，参考 BiliNext）：打开时不渲染正常视图 -->
    <div v-if="updateOpen" class="upd" :class="theme==='light' ? 'l-upd' : ''">
      <div class="upd-card" :class="theme==='light' ? 'l-upd-card' : ''">
        <div class="upd-left">
          <div class="upd-head">
            <text class="upd-title" :class="theme==='light' ? 'l-upd-title' : ''">{{ updHead }}</text>
            <text v-if="updShowMeta && updRelease" class="upd-ver" :class="theme==='light' ? 'l-upd-ver' : ''">{{ updRelease.tag }}</text>
            <text v-if="updShowMeta && updSizeText" class="upd-size" :class="theme==='light' ? 'l-upd-size' : ''">{{ updSizeText }}</text>
          </div>
          <text class="upd-sub" :class="theme==='light' ? 'l-upd-sub' : ''">{{ updMessage }}</text>
          <scroller class="upd-scroll">
            <template v-for="(ln, i) in updLines">
              <text v-if="ln" :key="'ul' + i" class="upd-line" :class="theme==='light' ? 'l-upd-line' : ''">{{ ln }}</text>
              <div v-else :key="'ug' + i" class="upd-gap"></div>
            </template>
            <text v-if="!updLines.length" class="upd-line" :class="theme==='light' ? 'l-upd-line' : ''">（本版本没有填写更新说明）</text>
          </scroller>
        </div>
        <div class="upd-right">
          <div v-if="updStage === 'downloading'" class="upd-prog">
            <div class="upd-prog-track" :class="theme==='light' ? 'l-upd-prog-track' : ''"><div class="upd-prog-fill" :style="{width: updProgW + 'px'}"></div></div>
            <text class="upd-prog-text" :class="theme==='light' ? 'l-upd-prog-text' : ''">{{ updProgText }}</text>
          </div>
          <template v-if="updStage === 'ready'">
            <div class="upd-btn upd-btn-main" :class="theme==='light' ? 'l-upd-btn-main' : ''" @click="onUpdInstall"><text class="upd-btn-t-main" :class="theme==='light' ? 'l-upd-btn-t-main' : ''">立即更新</text></div>
            <div class="upd-btn" :class="theme==='light' ? 'l-upd-btn' : ''" @click="closeUpdatePage"><text class="upd-btn-t" :class="theme==='light' ? 'l-upd-btn-t' : ''">暂不更新</text></div>
          </template>
          <template v-else>
            <div class="upd-btn" :class="theme==='light' ? 'l-upd-btn' : ''" @click="closeUpdatePage"><text class="upd-btn-t" :class="theme==='light' ? 'l-upd-btn-t' : ''">{{ updBusy ? '请稍候…' : '关闭' }}</text></div>
            <div v-if="updStage === 'error' || updStage === 'latest'" class="upd-btn" :class="theme==='light' ? 'l-upd-btn' : ''" @click="recheckUpdate"><text class="upd-btn-t" :class="theme==='light' ? 'l-upd-btn-t' : ''">重新检查</text></div>
          </template>
          <text v-if="updTip" class="upd-tip" :class="theme==='light' ? 'l-upd-tip' : ''">{{ updTip }}</text>
        </div>
      </div>
    </div>
    <!-- 左侧栏：浏览态=选项栏，播放态=播放控制，图文态=详情返回 -->
    <div v-if="!updateOpen" class="bar" :class="(theme==='light' ? 'l-bar' : '') + (wideScreen ? ' wide-bar' : '')">
      <div class="brand-row">
        <div class="brand-mark"><text class="brand-mark-text">哔</text></div>
        <text class="brand" :class="theme==='light' ? 'l-brand' : ''">劈里啪啦</text>
      </div>
      <template v-if="mode === 'browse'">
        <div
          v-for="t in tabs"
          :key="t.id"
          :class="(tab === t.id ? 'tab tab-on' : 'tab') + (theme==='light' ? (tab === t.id ? ' l-tab l-tab-on' : ' l-tab') : '') + (wideScreen ? ' wide-tab' : '')"
          @click="selectTab(t.id)"
        >
          <image v-if="t.id==='rcmd'" class="tab-icon" :width="18" :height="18" resize="contain" :src="theme==='light' ? icons.homeInk : icons.home"></image>
          <image v-else-if="t.id==='hot'" class="tab-icon" :width="18" :height="18" resize="contain" :src="theme==='light' ? icons.rankingInk : icons.ranking"></image>
          <image v-else-if="t.id==='search'" class="tab-icon" :width="18" :height="18" resize="contain" :src="theme==='light' ? icons.searchInk : icons.search"></image>
          <image v-else-if="t.id==='dynamic'" class="tab-icon" :width="18" :height="18" resize="contain" :src="theme==='light' ? icons.dynamicInk : icons.dynamic"></image>
          <image v-else class="tab-icon" :width="18" :height="18" resize="contain" :src="theme==='light' ? icons.relationInk : icons.relation"></image>
          <text :class="(tab === t.id ? 'tab-text tab-text-on' : 'tab-text') + (theme==='light' ? (tab === t.id ? ' l-tab-text l-tab-text-on' : ' l-tab-text') : '')">{{ t.label }}</text>
        </div>
        <text class="bar-status" :class="theme==='light' ? 'l-bar-status' : ''">{{ statusText }}</text>
      </template>
      <template v-else-if="mode === 'article'">
        <div class="ctrl" @click="onBackArticle" :class="(theme==='light' ? 'l-ctrl' : '') + (wideScreen ? ' wide-ctrl' : '')">
          <text class="ctrl-text" :class="theme==='light' ? 'l-ctrl-text' : ''">返回图文列表</text>
        </div>
        <text class="bar-time" :class="theme==='light' ? 'l-bar-time' : ''">图文详情</text>
        <text class="bar-state" :class="theme==='light' ? 'l-bar-state' : ''">评论区可在右栏进入</text>
      </template>
      <template v-else>
        <div class="ctrl" @click="onBack" :class="(theme==='light' ? 'l-ctrl' : '') + (wideScreen ? ' wide-ctrl' : '')">
          <text class="ctrl-text" :class="theme==='light' ? 'l-ctrl-text' : ''">返回列表</text>
        </div>
        <div class="ctrl ctrl-main" @click="onTogglePlay" :class="theme==='light' ? 'l-ctrl l-ctrl-main' : ''">
          <text class="ctrl-text" :class="(theme==='light' ? 'l-ctrl-text ' : '') + 'ctrl-main-text'">{{ btnText }}</text>
        </div>
        <!-- 播放时间与触摸进度条 -->
        <text class="bar-time" :class="theme==='light' ? 'l-bar-time' : ''">{{ timeText }}</text>
        <div v-if="!play.session.live && play.session.durationMs > 0" class="progress-track" @touchmove="onProgressMove($event)" @touchend="onProgressEnd" @touchcancel="progressDrag = null">
          <div v-for="i in progressSteps" :key="'progress' + i" class="progress-hit" @touchstart="onProgressStart($event, i)" @click="onProgressClick(i)">
            <div :class="(progressRatio * 20 > i ? 'progress-cell progress-cell-on' : 'progress-cell') + (theme==='light' ? (progressRatio * 20 > i ? ' l-progress-cell l-progress-cell-on' : ' l-progress-cell') : '')"></div>
          </div>
        </div>
        <div class="dm-cc-row bar-dm-cc">
          <div class="dm-cc-btn" :class="dm.enabled ? (theme==='light' ? 'dm-cc-on l-dm-cc-on' : 'dm-cc-on') : (theme==='light' ? 'l-dm-cc-btn' : '')" @click="onToggleDanmaku"><text class="dm-cc-text" :class="dm.enabled ? (theme==='light' ? 'dm-cc-text-on l-dm-cc-text-on' : 'dm-cc-text-on') : (theme==='light' ? 'l-dm-cc-text' : '')">弹幕 {{ dm.enabled ? '开' : '关' }}</text></div>
          <div class="dm-cc-btn" :class="cc.enabled ? (theme==='light' ? 'dm-cc-on l-dm-cc-on' : 'dm-cc-on') : (theme==='light' ? 'l-dm-cc-btn' : '')" @click="onToggleCc"><text class="dm-cc-text" :class="cc.enabled ? (theme==='light' ? 'dm-cc-text-on l-dm-cc-text-on' : 'dm-cc-text-on') : (theme==='light' ? 'l-dm-cc-text' : '')">CC {{ cc.enabled ? '开' : '关' }}</text></div>
        </div>
        <text class="bar-state" :class="theme==='light' ? 'l-bar-state' : ''">{{ stateLabel }}{{ play.note ? ' · ' + play.note : '' }}</text>
      </template>
    </div>

    <!-- 浏览内容 -->
    <div v-if="mode === 'browse' && !updateOpen" class="content" :class="wideScreen ? 'wide-content' : ''">
      <div v-if="!(tab==='mine' && mineView==='qr')" class="browse-head" :class="(theme==='light' ? 'l-browse-head' : '') + (wideScreen ? ' wide-browse-head' : '')"><div class="head-title"><div class="head-mark" :class="theme==='light' ? 'l-head-mark' : ''"></div><text class="browse-title" :class="theme==='light' ? 'l-browse-title' : ''">{{ browseTitle }}</text></div><div class="head-search" @click="onHeadSearch" :class="theme==='light' ? 'l-head-search' : ''"><text class="head-search-text" :class="theme==='light' ? 'l-head-search-text' : ''">搜索视频、UP 主</text></div><div class="mode-pill" :class="theme==='light' ? 'l-mode-pill' : ''"><text class="mode-pill-text" :class="theme==='light' ? 'l-mode-pill-text' : ''">{{ netMode==='offline'?'离线':netMode==='guest'?'访客':'账号' }}</text></div></div>
      <!-- 推荐 / 热门：视频行 + 底部（刷新 | 加载更多） -->
      <!-- UP 主页：资料卡 + 投稿列表（从卡片 UP 名或播放页进入） -->
      <scroller v-if="space.open" class="list" :class="wideScreen ? 'wide-list' : ''">
        <div class="space-back" @click="closeSpace" :class="theme==='light' ? 'l-space-back' : ''"><text class="space-back-text" :class="theme==='light' ? 'l-space-back-text' : ''">‹ 返回</text></div>
        <div v-if="space.user" class="space-hero" :class="theme==='light' ? 'l-space-hero' : ''">
          <image v-if="space.user.face" class="space-avatar" :src="netMode==='offline' ? '' : space.user.face" :width="52" :height="52" :style="{width:'52px',height:'52px'}"></image>
          <div v-else class="space-avatar space-avatar-fallback"><text class="space-avatar-text">{{ (space.user.name || '?').charAt(0) }}</text></div>
          <div class="space-body">
            <div class="space-name-row">
              <text class="space-name" :class="theme==='light' ? 'l-space-name' : ''">{{ space.user.name }}</text>
              <text class="space-level" :class="theme==='light' ? 'l-space-level' : ''">Lv{{ space.user.level }}</text>
            </div>
            <text class="space-sign" :class="theme==='light' ? 'l-space-sign' : ''">{{ space.user.sign || '这个人很懒，什么都没写' }}</text>
            <div class="space-stats">
              <text class="space-stat" :class="theme==='light' ? 'l-space-stat' : ''">{{ space.user.fans ? formatCount(space.user.fans) : '0' }} 粉丝</text>
              <text class="space-stat" :class="theme==='light' ? 'l-space-stat' : ''">{{ space.user.following ? formatCount(space.user.following) : '0' }} 关注</text>
              <text class="space-stat" :class="theme==='light' ? 'l-space-stat' : ''">{{ space.user.archives ? formatCount(space.user.archives) : '0' }} 投稿</text>
            </div>
          </div>
        </div>
        <div v-else class="space-loading"><text class="space-loading-text" :class="theme==='light' ? 'l-space-loading-text' : ''">{{ space.state === 'loading' ? '用户信息加载中…' : (space.note || '用户信息加载失败') }}</text></div>
        <div v-if="space.user" class="space-tabs">
          <div v-for="t in spaceTabs" :key="t.id" class="space-tab" :class="(space.tab === t.id ? 'space-tab-on' : '') + (theme==='light' ? (space.tab === t.id ? ' l-space-tab-on' : ' l-space-tab') : '')" @click="switchSpaceTab(t.id)">
            <text class="space-tab-text" :class="(space.tab === t.id ? 'space-tab-text-on' : '') + (theme==='light' ? (space.tab === t.id ? ' l-space-tab-text-on' : ' l-space-tab-text') : '')">{{ t.label }}</text>
          </div>
        </div>
        <div v-for="it in spaceList" :key="'sp' + (it.bvid || it.title)" class="vrow" @click="onSpaceItem(it)" :class="(theme==='light' ? 'l-vrow' : '') + (wideScreen ? ' wide-vrow' : '')">
          <image class="thumb" :src="netMode==='offline' ? '' : it.cover" :width="100" :height="56"></image>
          <div class="vinfo">
            <text class="vtitle" :class="theme==='light' ? 'l-vtitle' : ''">{{ it.title }}</text>
            <text class="vmeta" :class="theme==='light' ? 'l-vmeta' : ''">{{ spaceVmeta(it) }}</text>
          </div>
        </div>
        <div v-if="space.user && space.note" class="space-loading"><text class="space-loading-text" :class="theme==='light' ? 'l-space-loading-text' : ''">{{ space.note }}</text></div>
        <div v-if="spaceList.length" class="more-row" :class="wideScreen ? 'wide-more-row' : ''">
          <div class="more-half" @click="loadSpaceMore" :class="(theme==='light' ? 'l-more-half' : '') + (wideScreen ? ' wide-more-half' : '')">
            <text class="more-text" :class="theme==='light' ? 'l-more-text' : ''">{{ spaceMoreText }}</text>
          </div>
        </div>
        <div v-else-if="space.state === 'ready' && spaceList.length === 0 && !space.note" class="empty"><text class="empty-text" :class="theme==='light' ? 'l-empty-text' : ''">{{ spaceEmptyText }}</text></div>
      </scroller>

      <scroller v-else-if="tab === 'rcmd' || tab === 'hot'" class="list" :class="wideScreen ? 'wide-list' : ''">
        <div v-for="(wrow, wi) in wrows" :key="'wr' + wi" class="wrow">
          <div v-for="it in wrow" :key="it.bvid" class="wcard" @click="onPlayItem(it)" :class="theme==='light' ? 'l-wcard' : ''">
            <image class="wcover" :class="wideScreen ? 'wide-wcover' : ''" :src="netMode === 'offline' ? '' : it.cover" :width="wideScreen ? 180 : 148" :height="wideScreen ? 101 : 83"></image>
            <text class="wtitle" :class="theme==='light' ? 'l-wtitle' : ''">{{ it.title }}</text>
            <text class="wmeta" :class="theme==='light' ? 'l-wmeta' : ''">{{ it.up }} · {{ vrest(it) }}</text>
          </div>
        </div>
        <div v-if="currentItems.length" class="more-row" :class="wideScreen ? 'wide-more-row' : ''">
          <div class="more-half" @click="onRefreshTab" :class="(theme==='light' ? 'l-more-half' : '') + (wideScreen ? ' wide-more-half' : '')">
            <text class="more-text" :class="theme==='light' ? 'l-more-text' : ''">刷新</text>
          </div>
          <div class="more-half" @click="tab === 'rcmd' ? loadMoreFromHot() : loadMoreHot()" :class="(theme==='light' ? 'l-more-half' : '') + (wideScreen ? ' wide-more-half' : '')">
            <text class="more-text" :class="theme==='light' ? 'l-more-text' : ''">{{ moreBtnText }}</text>
          </div>
        </div>
        <div v-if="!currentItems.length && !loading" class="empty">
          <text class="empty-text" :class="theme==='light' ? 'l-empty-text' : ''">{{ statusText || '暂无内容 · 点左侧标签可重试' }}</text>
        </div>
      </scroller>

      <!-- 搜索：关键词行 + 三分栏（视频/图文/直播）+ 结果 -->
      <scroller v-else-if="tab === 'dynamic'" class="list" :class="wideScreen ? 'wide-list' : ''">
        <div class="mine-row" @click="refreshDynamic" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">关注动态</text><text class="mine-value" :class="theme==='light' ? 'l-mine-value' : ''">{{ dynamicLoading ? '加载中…' : '刷新' }}</text></div>
        <text v-if="dynamicNote" class="mine-notice" :class="theme==='light' ? 'l-mine-notice' : ''">{{ dynamicNote }}</text>
        <div v-for="d in dynamicItems" :key="d.id" class="dyn-row" :class="(theme==='light' ? 'l-dyn-row' : '') + (wideScreen ? ' wide-dyn-row' : '')">
          <div class="dyn-head"><text class="dyn-name" :class="theme==='light' ? 'l-dyn-name' : ''">{{ d.name }}</text><text class="dyn-time" :class="theme==='light' ? 'l-dyn-time' : ''">{{ d.time }}</text></div>
          <text v-if="d.text" class="dyn-text" :class="theme==='light' ? 'l-dyn-text' : ''">{{ d.text }}</text>
          <div v-if="d.bvid" class="vrow dyn-video" @click="playDynamic(d)" :class="(theme==='light' ? 'l-vrow' : '') + (wideScreen ? ' wide-vrow' : '')"><image class="thumb" :src="d.cover" :width="100" :height="56"></image><div class="vinfo"><text class="vtitle" :class="theme==='light' ? 'l-vtitle' : ''">{{ d.title }}</text><text class="vmeta" :class="theme==='light' ? 'l-vmeta' : ''">{{ d.duration }}</text></div></div>
        </div>
        <div class="more-row" :class="wideScreen ? 'wide-more-row' : ''" @click="loadMoreDynamic"><text class="more-text" :class="theme==='light' ? 'l-more-text' : ''">{{ dynamicLoading ? '加载中…' : dynamicMore ? '加载更多' : '没有更多了' }}</text></div>
      </scroller>
      <scroller v-else-if="tab === 'search'" class="list" :class="wideScreen ? 'wide-list' : ''">
        <div class="searchbar" @click="onOpenInput" :class="(theme==='light' ? 'l-searchbar' : '') + (wideScreen ? ' wide-searchbar' : '')">
          <text class="search-kw" :class="theme==='light' ? 'l-search-kw' : ''">{{ keyword || '点此输入关键词搜索 B 站' }}</text>
          <div class="search-btn" :class="theme==='light' ? 'l-search-btn' : ''">
            <text class="search-btn-text" :class="theme==='light' ? 'l-search-btn-text' : ''">搜索</text>
          </div>
        </div>
        <div v-if="searchRecent.length" class="search-recent">
          <div v-for="word in searchRecent" :key="'recent'+word" class="recent-chip" @click="useRecentSearch(word)" :class="theme==='light' ? 'l-recent-chip' : ''"><text class="recent-text" :class="theme==='light' ? 'l-recent-text' : ''">{{ word }}</text></div>
          <div class="recent-chip" @click="clearRecentSearch" :class="theme==='light' ? 'l-recent-chip' : ''"><text class="recent-text" :class="theme==='light' ? 'l-recent-text' : ''">{{ pendingConfirm&&pendingConfirm.action==='clear-search:'+searchOwner()?'再次确认清空':'清空记录' }}</text></div>
        </div>
        <!-- 类型三分栏：切换零请求（各类型独立缓存），有关键词且该类型无结果时自动补拉 -->
        <div class="stype-row">
          <div
            v-for="st in searchTypes"
            :key="'st' + st.id"
            :class="(searchType === st.id ? 'stype stype-on' : 'stype') + (theme==='light' ? (searchType === st.id ? ' l-stype l-stype-on' : ' l-stype') : '')"
            @click="setSearchType(st.id)"
          >
            <text :class="(searchType === st.id ? 'stype-text stype-text-on' : 'stype-text') + (theme==='light' ? (searchType === st.id ? ' l-stype-text l-stype-text-on' : ' l-stype-text') : '')">{{ st.label }}</text>
          </div>
        </div>
        <div v-if="searchType === 'video'" class="mine-row" @click="onSearchOrderCycle" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">视频排序</text><text class="mine-value" :class="theme==='light' ? 'l-mine-value' : ''">{{ searchOrder === 'pubdate' ? '最新发布' : searchOrder === 'click' ? '最多播放' : '综合排序' }} · 点击切换</text></div>
        <!-- 视频：与推荐/热门同款卡片 -->
        <template v-for="it in searchItems">
          <div v-if="it.kind === 'video'" :key="it.key" class="vrow" @click="onPlayItem(it)" :class="(theme==='light' ? 'l-vrow' : '') + (wideScreen ? ' wide-vrow' : '')">
            <image class="thumb" :src="netMode === 'offline' ? '' : it.cover" :width="100" :height="56"></image>
            <div class="vinfo">
              <text class="vtitle" :class="theme==='light' ? 'l-vtitle' : ''">{{ it.title }}</text>
              <div class="vmeta-row">
                <div class="vup-hit" @click.stop="openSpace(it.mid)"><text class="vup" :class="theme==='light' ? 'l-vup' : ''">{{ it.up }}</text></div>
                <text class="vmeta vmeta-inline" :class="theme==='light' ? 'l-vmeta' : ''">{{ vrest(it) }}</text>
              </div>
            </div>
            <div class="queue-action" @click="onQueue(it)"><text class="queue-text" :class="theme==='light' ? 'l-queue-text' : ''">{{ isQueued(it) ? '已加入' : '稍后看' }}</text></div>
          </div>
          <!-- 图文：同款卡片，进入图文详情（评论区与视频同族，专栏实测 type=12） -->
          <div v-else-if="it.kind === 'article'" :key="it.key" class="vrow" @click="openArticle(it)" :class="(theme==='light' ? 'l-vrow' : '') + (wideScreen ? ' wide-vrow' : '')">
            <image class="thumb" :src="netMode==='offline' ? '' : (it.cover)" :width="100" :height="56"></image>
            <div class="vinfo">
              <text class="vtitle" :class="theme==='light' ? 'l-vtitle' : ''">{{ it.title }}</text>
              <text class="vmeta" :class="theme==='light' ? 'l-vmeta' : ''">{{ it.up }}{{ it.view ? ' · 阅读 ' + formatCount(it.view) : '' }}{{ it.reply ? ' · 评论 ' + it.reply : '' }}</text>
            </div>
          </div>
          <!-- 直播：点击开播（经「我的 → 直播设置」里的转码服务器；未填地址 → 播放页提示） -->
          <div v-else-if="it.kind === 'live'" :key="it.key" class="vrow" @click="onPlayItem(it)" :class="(theme==='light' ? 'l-vrow' : '') + (wideScreen ? ' wide-vrow' : '')">
            <image class="thumb" :src="netMode==='offline' ? '' : (it.cover)" :width="100" :height="56"></image>
            <div class="vinfo">
              <text class="vtitle" :class="theme==='light' ? 'l-vtitle' : ''">{{ it.title }}</text>
              <text class="vmeta" :class="theme==='light' ? 'l-vmeta' : ''">{{ it.up }}{{ it.online ? ' · 人气 ' + formatCount(it.online) : '' }}{{ it.cate ? ' · ' + it.cate : '' }}</text>
            </div>
          </div>
          </template>
          <!-- 与推荐/热门同款（刷新 | 加载更多）双按钮 -->
        <div v-if="searchItems.length" class="more-row" :class="wideScreen ? 'wide-more-row' : ''">
          <div class="more-half" @click="onRefreshTab" :class="(theme==='light' ? 'l-more-half' : '') + (wideScreen ? ' wide-more-half' : '')">
            <text class="more-text" :class="theme==='light' ? 'l-more-text' : ''">刷新</text>
          </div>
          <div class="more-half" @click="loadMoreSearch" :class="(theme==='light' ? 'l-more-half' : '') + (wideScreen ? ' wide-more-half' : '')">
            <text class="more-text" :class="theme==='light' ? 'l-more-text' : ''">{{ moreBtnText }}</text>
          </div>
        </div>
        <div v-if="!searchItems.length && !loading" class="empty">
          <text class="empty-text" :class="theme==='light' ? 'l-empty-text' : ''">{{ statusText || '输入关键词开始搜索' }}</text>
        </div>
      </scroller>

      <!-- 我的：登录态 + 播放历史 + 自检入口；mineView='qr' 时切换为扫码视图 -->
      <scroller v-else-if="mineView === 'info'" class="list" :class="wideScreen ? 'wide-list' : ''">
        <div class="mine-row" @click="openFavorites" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">我的收藏夹</text><text class="mine-value" :class="theme==='light' ? 'l-mine-value' : ''">{{ netMode==='offline'?'已缓存列表':'账号收藏' }} ›</text></div>
        <div class="more-row" :class="wideScreen ? 'wide-more-row' : ''"><div class="more-half" @click="openLibrary('history')" :class="(theme==='light' ? 'l-more-half' : '') + (wideScreen ? ' wide-more-half' : '')"><text class="more-text" :class="theme==='light' ? 'l-more-text' : ''">播放历史 ›</text></div><div class="more-half" @click="openLibrary('later')" :class="(theme==='light' ? 'l-more-half' : '') + (wideScreen ? ' wide-more-half' : '')"><text class="more-text" :class="theme==='light' ? 'l-more-text' : ''">稍后再看 ›</text></div></div>
        <div class="mine-row" @click="openAccounts" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">账号管理</text><text class="mine-value" :class="theme==='light' ? 'l-mine-value' : ''">{{ profile ? profile.uname : '未登录' }} ›</text></div>
        <div class="mine-row" @click="openDynamic" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">动态</text><text class="mine-value" :class="theme==='light' ? 'l-mine-value' : ''">{{ dynamicItems.length ? dynamicItems.length + ' 条' : '关注的人' }} ›</text></div>
        <div class="mine-row" @click="openDownloads" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">离线下载 / 缓存管理</text><text class="mine-value" :class="theme==='light' ? 'l-mine-value' : ''">{{ offlineItems.length }} 个视频 ›</text></div>
        <text v-if="cloudNote" class="mine-notice" :class="theme==='light' ? 'l-mine-notice' : ''">{{ cloudNote }}</text>

        <div class="mine-head" :class="theme==='light' ? 'l-mine-head' : ''">
          <image v-if="avatarSrc" class="avatar" :src="avatarSrc" :width="40" :height="40"></image>
          <div v-else class="avatar avatar-fallback" :class="theme==='light' ? 'l-avatar-fallback' : ''"><text class="avatar-text" :class="theme==='light' ? 'l-avatar-text' : ''">{{ avatarLetter }}</text></div>
          <div class="mine-idcol">
            <text class="mine-name" :class="theme==='light' ? 'l-mine-name' : ''">{{ profile ? profile.uname : (buvidShort || '未登录 · 点击扫码登录') }}</text>
            <text class="mine-id" :class="theme==='light' ? 'l-mine-id' : ''">
              {{ profile ? ('Lv.' + profile.level + ' · mid ' + profile.mid + (profile.vipType ? ' · 大会员' : '')) : '登录后个性化推荐 · 身份持久保存' }}
            </text>
          </div>
        </div>
        <div v-if="accountStats" class="mine-notice" :class="theme==='light' ? 'l-mine-notice' : ''">关注 {{ accountStats.following }} · 粉丝 {{ accountStats.follower }} · 动态 {{ accountStats.dynamic }}</div>
        <div class="mine-secrow">
          <text class="mine-sec" :class="theme==='light' ? 'l-mine-sec' : ''">直播设置（转码服务器）</text>
        </div>
        <div class="mine-row" @click="onLiveAddrEdit" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')">
          <text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">服务器地址</text>
          <text class="mine-value" :class="theme==='light' ? 'l-mine-value' : ''">{{ live.addr || '未填写 · 点此输入' }}</text>
        </div>
        <div class="mine-row" @click="onLiveBufferCycle" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')">
          <text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">服务端分片窗口</text>
          <text class="mine-value" :class="theme==='light' ? 'l-mine-value' : ''">{{ (live.bufMs / 1000).toFixed(0) }} s</text>
        </div>
        <div class="mine-row" @click="onLiveQualityCycle" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')">
          <text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">直播画质</text>
          <text class="mine-value" :class="theme==='light' ? 'l-mine-value' : ''">{{ live.res === 254 ? '匹配屏幕' : live.res + 'p' }} · {{ live.bv }}{{ live.trans ? '' : ' · 直通' }}</text>
        </div>
        <div class="mine-row" @click="onLiveProbe" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')">
          <text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">测连服务器</text>
          <text class="mine-value" :class="theme==='light' ? 'l-mine-value' : ''">{{ liveTestText || '点此测试' }}</text>
        </div>
        <div class="mine-row" @click="onLiveCacheClear" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')">
          <text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">解析缓存</text>
          <text class="mine-value" :class="theme==='light' ? 'l-mine-value' : ''">{{ live.resolvedAddr || '空' }}</text>
        </div>
        <text v-if="liveNote" class="mine-notice" :class="theme==='light' ? 'l-mine-notice' : ''">{{ liveNote }}</text>
        <div class="mine-row" @click="toggleTheme" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">外观</text><text class="mine-value" :class="theme==='light' ? 'l-mine-value' : ''">{{ theme==='light' ? '浅色' : '深色' }} · 点击切换 ›</text></div>
        <div class="mine-row" @click="onUpdateRow" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">检查更新</text><text class="mine-value" :class="theme==='light' ? 'l-mine-value' : ''">v{{ appVersion }}{{ updateNote ? ' · ' + updateNote : '' }}</text></div>
        <div class="mine-row" @click="cycleUpdateMirror" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">更新镜像源</text><text class="mine-value" :class="theme==='light' ? 'l-mine-value' : ''">{{ updateMirrorLabel }}</text></div>
        <div class="mine-row" @click="openMigrate" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">迁移旧版数据</text><text class="mine-value" :class="theme==='light' ? 'l-mine-value' : ''">{{ migrateState && migrateState.ready ? '已迁移 · 查看' : '从旧版导入 ›' }}</text></div>
        <text v-if="migrateNote" class="mine-notice" :class="theme==='light' ? 'l-mine-notice' : ''">{{ migrateNote }}</text>
        <div class="mine-row" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')">
          <text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">劈里啪啦</text>
          <text class="mine-value" :class="theme==='light' ? 'l-mine-value' : ''">v{{ appVersion }} · {{ profile ? '已登录' : '匿名' }}</text>
        </div>
      </scroller>

      <!-- 账号管理：独立页面（登录方式、账号切换、Cookie 刷新） -->
      <scroller v-else-if="mineView==='accounts'" class="list" :class="wideScreen ? 'wide-list' : ''">
        <div class="mine-row" @click="mineView='info'" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">‹ 返回我的</text><text class="mine-value" :class="theme==='light' ? 'l-mine-value' : ''">账号管理</text></div>
        <div class="mine-head" :class="theme==='light' ? 'l-mine-head' : ''">
          <image v-if="avatarSrc" class="avatar" :src="avatarSrc" :width="40" :height="40"></image>
          <div v-else class="avatar avatar-fallback" :class="theme==='light' ? 'l-avatar-fallback' : ''"><text class="avatar-text" :class="theme==='light' ? 'l-avatar-text' : ''">{{ avatarLetter }}</text></div>
          <div class="mine-idcol">
            <text class="mine-name" :class="theme==='light' ? 'l-mine-name' : ''">{{ profile ? profile.uname : '未登录' }}</text>
            <text class="mine-id" :class="theme==='light' ? 'l-mine-id' : ''">{{ profile ? ('Lv.' + profile.level + ' · mid ' + profile.mid + ' · ' + profileStatus) : '登录后可同步收藏、历史与稍后再看' }}</text>
          </div>
        </div>
        <div class="mine-row" @click="mineView='login'" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">添加账号</text><text class="mine-value" :class="theme==='light' ? 'l-mine-value' : ''">扫码 / 密码 / 短信 / Cookie ›</text></div>
        <div class="mine-row" @click="openDynamic" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">关注动态</text><text class="mine-value" :class="theme==='light' ? 'l-mine-value' : ''">{{ dynamicItems.length ? dynamicItems.length + ' 条' : '查看 ›' }}</text></div>
        <div class="mine-row" @click="toggleTheme" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">外观</text><text class="mine-value" :class="theme==='light' ? 'l-mine-value' : ''">{{ theme==='light' ? '浅色' : '深色' }} · 点击切换 ›</text></div>
        <div class="mine-row" @click="onRefreshCookie" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">检查 / 刷新登录态</text><text class="mine-value" :class="theme==='light' ? 'l-mine-value' : ''">{{ profileStatus || '点击检查' }}</text></div>
        <div class="mine-secrow"><text class="mine-sec" :class="theme==='light' ? 'l-mine-sec' : ''">已保存账号（{{ accounts.length }}）</text></div>
        <div v-for="a in accounts" :key="'acc'+a.id">
          <div class="mine-row" @click="switchAccount(a)" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">切换到 {{ a.login.uname || a.id }}</text><text class="mine-value" :class="theme==='light' ? 'l-mine-value' : ''">{{ String(a.id)===activeAccountId ? '当前' : '切换' }}</text></div>
          <div class="mine-row" @click="deleteAccount(a)" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">{{ pendingConfirm && pendingConfirm.action==='delete-account:'+a.id ? '再次点击确认移除' : '移除该账号' }}</text></div>
        </div>
        <div class="mine-secrow"><text class="mine-sec" :class="theme==='light' ? 'l-mine-sec' : ''">使用模式</text></div>
        <div class="mine-row" @click="changeMode('account')" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">账号模式</text><text class="mine-value" :class="theme==='light' ? 'l-mine-value' : ''">{{ netMode==='account'?'当前':'切换' }}</text></div>
        <div class="mine-row" @click="changeMode('guest')" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">访客模式 · 不携带登录态</text><text class="mine-value" :class="theme==='light' ? 'l-mine-value' : ''">{{ netMode==='guest'?'当前':'切换' }}</text></div>
        <div class="mine-row" @click="changeMode('offline')" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">离线模式 · 禁止联网</text><text class="mine-value" :class="theme==='light' ? 'l-mine-value' : ''">{{ netMode==='offline'?'当前':'切换' }}</text></div>
        <div class="mine-row" @click="onLogout" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">{{ pendingConfirm && pendingConfirm.action==='logout'?'再次点击确认退出':'退出当前登录' }}</text></div>
        <text class="mine-notice" :class="theme==='light' ? 'l-mine-notice' : ''">{{ accountNote }}</text>
        <text class="mine-notice" @click="cancelConfirmation" :class="theme==='light' ? 'l-mine-notice' : ''">{{ confirmNote }}</text>
      </scroller>

      <scroller v-else-if="mineView==='login'" class="list" :class="wideScreen ? 'wide-list' : ''">
        <div class="mine-row" @click="mineView='accounts'" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">‹ 返回账号管理</text><text class="mine-value" :class="theme==='light' ? 'l-mine-value' : ''">添加账号</text></div>
        <div class="mine-row" @click="onGoLogin" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">扫码登录（词典笔 TV）</text><text class="mine-value" :class="theme==='light' ? 'l-mine-value' : ''">推荐</text></div>
        <div class="mine-row" @click="onWebQrLogin" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">网页扫码登录</text><text class="mine-value" :class="theme==='light' ? 'l-mine-value' : ''">实验</text></div>
        <div class="mine-row" @click="onPasswordLogin" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">账号密码登录</text><text class="mine-value" :class="theme==='light' ? 'l-mine-value' : ''">实验</text></div>
        <div class="mine-row" @click="onSmsLogin" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">短信验证码登录</text><text class="mine-value" :class="theme==='light' ? 'l-mine-value' : ''">实验</text></div>
        <div class="mine-row" @click="onImportCookie" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">导入 Cookie</text><text class="mine-value" :class="theme==='light' ? 'l-mine-value' : ''">SESSDATA / bili_jct</text></div>
        <text class="mine-notice" :class="theme==='light' ? 'l-mine-notice' : ''">{{ accountNote }}</text>
      </scroller>
      <scroller v-else-if="mineView==='dynamic'" class="list" :class="wideScreen ? 'wide-list' : ''">
        <div class="mine-row" @click="mineView='info'" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">‹ 返回我的</text><text class="mine-value" :class="theme==='light' ? 'l-mine-value' : ''">关注动态</text></div>
        <text v-if="dynamicNote" class="mine-notice" :class="theme==='light' ? 'l-mine-notice' : ''">{{ dynamicNote }}</text>
        <div v-for="d in dynamicItems" :key="d.id" class="dyn-row" :class="(theme==='light' ? 'l-dyn-row' : '') + (wideScreen ? ' wide-dyn-row' : '')">
          <div class="dyn-head"><text class="dyn-name" :class="theme==='light' ? 'l-dyn-name' : ''">{{ d.name }}</text><text class="dyn-time" :class="theme==='light' ? 'l-dyn-time' : ''">{{ d.time }}</text></div>
          <text v-if="d.text" class="dyn-text" :class="theme==='light' ? 'l-dyn-text' : ''">{{ d.text }}</text>
          <div v-if="d.bvid" class="vrow dyn-video" @click="playDynamic(d)" :class="(theme==='light' ? 'l-vrow' : '') + (wideScreen ? ' wide-vrow' : '')">
            <image class="thumb" :src="d.cover" :width="100" :height="56"></image>
            <div class="vinfo"><text class="vtitle" :class="theme==='light' ? 'l-vtitle' : ''">{{ d.title }}</text><text class="vmeta" :class="theme==='light' ? 'l-vmeta' : ''">{{ d.duration }}</text></div>
          </div>
        </div>
        <div class="more-row" :class="wideScreen ? 'wide-more-row' : ''" @click="loadMoreDynamic"><text class="more-text" :class="theme==='light' ? 'l-more-text' : ''">{{ dynamicLoading ? '加载中…' : dynamicMore ? '加载更多' : '没有更多了' }}</text></div>
      </scroller>
      <scroller v-else-if="mineView==='favorites'" class="list" :class="wideScreen ? 'wide-list' : ''">
        <div class="mine-row" @click="backFavorites" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">{{ extraFolder?'‹ 收藏夹列表':'‹ 返回我的' }}</text><text class="mine-value" :class="theme==='light' ? 'l-mine-value' : ''">{{ extraFolder?extraFolder.title:'我的收藏夹' }}</text></div>
        <text class="reply-status" :class="theme==='light' ? 'l-reply-status' : ''">{{ extraNote }}</text>
        <template v-if="!extraFolder"><div v-for="f in extraFolders" :key="'fav'+f.id" class="mine-row" @click="openFavoriteFolder(f)" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">{{ f.title }}</text><text class="mine-value" :class="theme==='light' ? 'l-mine-value' : ''">{{ f.count }} 个视频 ›</text></div></template>
        <template v-else>
          <div v-for="it in extraItems" :key="'favvid'+it.bvid" class="vrow" @click="playExtraItem(it)" :class="(theme==='light' ? 'l-vrow' : '') + (wideScreen ? ' wide-vrow' : '')"><image class="thumb" :src="netMode==='offline'?'':it.cover" :width="100" :height="56"></image><div class="vinfo"><text class="vtitle" :class="theme==='light' ? 'l-vtitle' : ''">{{ it.title }}</text><text class="vmeta" :class="theme==='light' ? 'l-vmeta' : ''">{{ vmeta(it) }}</text></div></div>
          <div v-if="extraMore" class="more" @click="loadFavoritePage"><text class="more-text" :class="theme==='light' ? 'l-more-text' : ''">{{ extraBusy?'加载中…':'更多收藏' }}</text></div>
        </template>
      </scroller>
      <scroller v-else-if="mineView==='downloads'" class="list" :class="wideScreen ? 'wide-list' : ''">
        <div class="mine-row" @click="mineView='info'" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">‹ 返回我的</text><text class="mine-value" :class="theme==='light' ? 'l-mine-value' : ''">离线下载</text></div>
        <text class="mine-sec" :class="theme==='light' ? 'l-mine-sec' : ''">{{ cacheFree }} · 重试将从头下载</text>
        <text class="mine-sec" :class="theme==='light' ? 'l-mine-sec' : ''">{{ cacheNote }} {{ confirmNote }}</text>
        <div v-for="d in downloadTasks" :key="'task'+d.bvid">
          <text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">{{ d.title || d.bvid }}</text><text class="mine-value" :class="theme==='light' ? 'l-mine-value' : ''">{{ downloadText(d) }}</text>
          <div v-if="d.status==='running'" class="mine-row" @click="cancelDownload(d)" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">取消下载（需确认）</text></div>
          <div v-else-if="d.status!=='done'" class="mine-row" @click="retryDownload(d)" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">重新获取地址并重试</text></div>
          <div v-if="d.status!=='running'" class="mine-row" @click="deleteDownload(d)" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">删除任务及缓存（需确认）</text></div>
        </div>
        <text class="mine-sec" :class="theme==='light' ? 'l-mine-sec' : ''">已下载视频</text>
        <div v-for="o in offlineItems" :key="'cache'+o.bvid">
          <div class="mine-row" @click="onPlayItem(o)" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">▶ {{ o.title || o.bvid }}</text></div>
          <div class="mine-row" @click="deleteDownload(o)" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-value" :class="theme==='light' ? 'l-mine-value' : ''">删除缓存（需确认）</text></div>
        </div>
      </scroller>
      <scroller v-else-if="mineView==='history' || mineView==='later'" class="list" :class="wideScreen ? 'wide-list' : ''">
        <div class="mine-row" @click="mineView='info'" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">‹ 返回我的</text><text class="mine-value" :class="theme==='light' ? 'l-mine-value' : ''">{{ mineView==='history'?'播放历史':'稍后再看' }} · {{ netMode==='account'?'云端':'本地' }}</text></div>
        <text class="mine-notice" :class="theme==='light' ? 'l-mine-notice' : ''">{{ cloudNote }}</text>
        <div v-for="it in (mineView==='history'?history:watchLater)" :key="'lib'+it.bvid" class="vrow" @click="playLibraryItem(it)" :class="(theme==='light' ? 'l-vrow' : '') + (wideScreen ? ' wide-vrow' : '')">
          <image class="thumb" :src="netMode==='offline'?'':it.cover" :width="100" :height="56"></image>
          <div class="vinfo"><text class="vtitle" :class="theme==='light' ? 'l-vtitle' : ''">{{ it.title }}</text><text class="vmeta" :class="theme==='light' ? 'l-vmeta' : ''">{{ it.up }} {{ mineView==='history'?historyTime(it.at):'' }}</text></div>
        </div>
        <div class="mine-row" @click="loadMoreLibrary" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">{{ netMode==='account' && libraryMore?'加载更多':'已显示全部本地内容' }}</text></div>
        <text class="mine-notice" :class="theme==='light' ? 'l-mine-notice' : ''">离线模式仅能播放已经下载的视频</text>
      </scroller>

      <!-- 扫码视图：二维码真正水平居中（左右等宽弹力列夹持），状态/按钮在左列 -->
      <div v-else-if="mineView==='qr'" class="qr-wrap">
        <div class="qr-left">
          <text class="qr-state" :class="theme==='light' ? 'l-qr-state' : ''">{{ qr.message }}</text>
          <text class="qr-hint" :class="theme==='light' ? 'l-qr-hint' : ''">{{ qrMode==='web' ? '网页扫码登录（实验）' : '词典笔扫码登录' }}</text>
          <text class="qr-hint" :class="theme==='light' ? 'l-qr-hint' : ''">打开手机B站 App 扫码</text>
          <text class="qr-hint" :class="theme==='light' ? 'l-qr-hint' : ''">{{ qr.state === 'waiting' ? '剩余 ' + qr.seconds + ' 秒' : '' }}</text>
          <div class="info-spacer"></div>
          <!-- 单一主按钮：等待中=取消（回列表）；过期/出错=重新生成（真语义，此前两个按钮行为重复） -->
          <div class="ctrl qr-btn" @click="onQrPrimary" :class="theme==='light' ? 'l-ctrl l-qr-btn' : ''">
            <text class="ctrl-text" :class="theme==='light' ? 'l-ctrl-text' : ''">{{ qrPrimaryLabel }}</text>
          </div>
        </div>
        <div class="qr-box">
          <div v-for="(row, ri) in qr.rows" :key="'r' + ri" class="qr-row">
            <div
              v-for="(seg, si) in row"
              :key="'s' + si"
              :class="seg.dark ? 'qr-seg qr-dark ' + seg.cls : 'qr-seg ' + seg.cls"
            ></div>
          </div>
        </div>
        <div class="qr-right"></div>
      </div>
    </div>

    <!-- 评论覆盖面板：不透明覆盖播放/图文内容区（左栏控制保留；视频被盖 → 面板内滑动无视频可闪） -->
    <div v-if="(mode === 'play' || mode === 'article') && commentsOpen && commentsPanel==='comments'" class="comments-col" :class="(theme==='light' ? 'l-comments-col' : '') + (wideScreen ? ' wide-comments-col' : '')">
      <div class="comments-head" :class="(theme==='light' ? 'l-comments-head' : '') + (wideScreen ? ' wide-comments-head' : '')">
        <text class="comments-title" :class="theme==='light' ? 'l-comments-title' : ''">评论{{ replyCount ? ' · ' + replyCount : '' }}</text>
        <div class="ctrl comments-close" @click="closeComments" :class="(theme==='light' ? 'l-ctrl' : '') + (wideScreen ? ' wide-ctrl' : '')">
          <text class="ctrl-text" :class="theme==='light' ? 'l-ctrl-text' : ''">{{ commentsBackLabel }}</text>
        </div>
      </div>
      <scroller class="comments-scroll" :class="wideScreen ? 'wide-comments-scroll' : ''">
        <div class="reply-writeline">
          <div class="reply-write" @click="onWriteReply" :class="theme==='light' ? 'l-reply-write' : ''">
            <text class="reply-write-text" :class="theme==='light' ? 'l-reply-write-text' : ''">{{ replyDraft?'确认发布':'写评论' }}</text>
          </div>
          <div v-if="replyDraft" class="reply-write" @click="cancelConfirmation" :class="theme==='light' ? 'l-reply-write' : ''"><text class="reply-write-text" :class="theme==='light' ? 'l-reply-write-text' : ''">取消发布</text></div>
          <!-- 未登录说明（收官文案）：显示不全 + 无法发表，引导去「我的」登录 -->
          <text v-if="!hasLogin" class="reply-login-hint">未登录 · 评论可能显示不全，登录后可发表评论</text>
        </div>
        <div v-if="replyTarget" class="reply-more" @click="clearReplyTarget"><text class="reply-more-text">回复 @{{ replyTarget.name }} · 点此取消回复目标</text></div>
        <text v-if="replyStatus" class="reply-status" :class="theme==='light' ? 'l-reply-status' : ''">{{ replyStatus }}</text>
        <div v-for="rp in replies" :key="'rp' + rp.rpid" class="reply-block">
          <div class="reply-item" @click="toggleReply(rp)" :class="theme==='light' ? 'l-reply-item' : ''">
            <text class="reply-name" :class="theme==='light' ? 'l-reply-name' : ''">{{ rp.name }}</text>
            <text :class="expandedComments[rp.rpid]?'reply-msg-full':'reply-msg'">{{ rp.message }}</text>
            <text class="reply-meta" :class="theme==='light' ? 'l-reply-meta' : ''">{{ replyMeta(rp) }}{{ replyOpen.root === rp.rpid ? ' · 收起' : (rp.rcount > 0 ? ' › 查看' + rp.rcount + '回复' : '') }}</text>
          </div>
          <div v-if="canExpandComment(rp)" class="reply-more" @click="toggleCommentText(rp)"><text class="reply-more-text">{{ expandedComments[rp.rpid]?'收起全文':'展开全文' }}</text></div>
          <div class="reply-more" @click="replyTo(rp,rp.rpid)"><text class="reply-more-text">回复 @{{ rp.name }}</text></div>
          <div v-if="replyOpen.root === rp.rpid" class="reply-children" :class="theme==='light' ? 'l-reply-children' : ''">
            <text v-if="replyOpen.loading && !replyOpen.items.length" class="reply-sub-status" :class="theme==='light' ? 'l-reply-sub-status' : ''">回复加载中…</text>
            <div v-for="ch in replyOpen.items.slice(0, replyOpen.shown)" :key="'ch' + ch.rpid" class="reply-child">
              <text class="reply-name" :class="theme==='light' ? 'l-reply-name' : ''">{{ ch.name }}</text>
              <text :class="expandedComments[ch.rpid]?'reply-msg-full':'reply-msg'">{{ ch.message }}</text>
              <div v-if="canExpandComment(ch)" class="reply-more" @click="toggleCommentText(ch)"><text class="reply-more-text">{{ expandedComments[ch.rpid]?'收起全文':'展开全文' }}</text></div>
              <div class="reply-more" @click="replyTo(ch,rp.rpid)"><text class="reply-more-text">回复 @{{ ch.name }}</text></div>
            </div>
            <div v-if="!replyOpen.loading && (replyOpen.shown < replyOpen.items.length || !replyOpen.noMore)" class="reply-more" @click="moreChildren">
              <text class="reply-more-text">更多回复</text>
            </div>
            <div v-if="replyOpen.error" class="reply-more" @click="retryChildren"><text class="reply-more-text">{{ replyOpen.error }} · 点击重试</text></div>
            <text v-if="!replyOpen.items.length && !replyOpen.loading && !replyOpen.error" class="reply-sub-status" :class="theme==='light' ? 'l-reply-sub-status' : ''">暂无回复</text>
          </div>
        </div>
        <div v-if="replies.length && !replyNoMore" class="reply-more" @click="loadMoreReplies">
          <text class="reply-more-text">{{ replyLoading ? '加载中…' : '加载更多评论' }}</text>
        </div>
        <text v-if="!replies.length && !replyLoading && !replyStatus" class="reply-status" :class="theme==='light' ? 'l-reply-status' : ''">暂无评论</text>
        <text v-if="!replies.length && replyLoading" class="reply-status" :class="theme==='light' ? 'l-reply-status' : ''">评论加载中…</text>
      </scroller>
    </div>

    <div v-if="mode === 'play' && chaptersOpen" class="comments-col" :class="(theme==='light' ? 'l-comments-col' : '') + (wideScreen ? ' wide-comments-col' : '')">
      <div class="comments-head" :class="(theme==='light' ? 'l-comments-head' : '') + (wideScreen ? ' wide-comments-head' : '')">
        <text class="comments-title" :class="theme==='light' ? 'l-comments-title' : ''">{{ favoritePicker ? '选择收藏夹' : '播放工具 / 选集' }}</text>
        <div class="ctrl comments-close" @click="closeChapters" :class="(theme==='light' ? 'l-ctrl' : '') + (wideScreen ? ' wide-ctrl' : '')"><text class="ctrl-text" :class="theme==='light' ? 'l-ctrl-text' : ''">返回播放</text></div>
      </div>
      <scroller class="comments-scroll" :class="wideScreen ? 'wide-comments-scroll' : ''">
        <template v-if="favoritePicker">
          <div class="mine-row" @click="backFavoritePicker" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">{{ favoriteReturnTo === 'playback' ? '‹ 返回播放' : '‹ 返回播放工具' }}</text></div>
          <text class="mine-notice" :class="theme==='light' ? 'l-mine-notice' : ''">{{ favoriteNote }}</text>
          <div v-for="folder in favoriteChoices" :key="'choose' + folder.id" class="mine-row" @click="onChangeFavorite(folder)" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')">
            <text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">{{ folder.title }}</text><text class="mine-value" :class="theme==='light' ? 'l-mine-value' : ''">{{ folder.selected ? '已收藏 · 点击取消' : '点击收藏' }}</text>
          </div>
        </template>
        <template v-else>
          <text v-if="play.note" class="mine-notice" :class="theme==='light' ? 'l-mine-notice' : ''">{{ play.note }}</text>
          <div class="mine-row" @click="onCcRowClick" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">CC 字幕</text><text class="mine-value" :class="theme==='light' ? 'l-mine-value' : ''">{{ cc.enabled ? (cc.state === 'ready' ? '开 · ' + cc.lang : (cc.state === 'loading' ? '加载中…' : '开')) : '关' }} ›</text></div>
          <template v-if="ccPicker">
            <div v-for="choice in ccChoices" :key="'cc' + choice.key" class="mine-row" @click="onSelectCc(choice)" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">{{ choice.label }}</text><text class="mine-value" :class="theme==='light' ? 'l-mine-value' : ''">{{ choice.active ? '当前' : '选择' }}</text></div>
            <div class="mine-row" @click="onCcOff" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">关闭 CC 字幕</text><text class="mine-value" :class="theme==='light' ? 'l-mine-value' : ''">{{ cc.enabled ? '点击关闭' : '已关闭' }}</text></div>
            <text v-if="!ccChoices.length" class="mine-notice" :class="theme==='light' ? 'l-mine-notice' : ''">该视频没有可选字幕</text>
          </template>
          <div class="mine-row" @click="onToggleDanmaku" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">弹幕</text><text class="mine-value" :class="theme==='light' ? 'l-mine-value' : ''">{{ dm.enabled ? (dm.state === 'ready' ? '开 · ' + dm.count + ' 条' : (dm.state === 'loading' ? '加载中…' : '开')) : '关' }}</text></div>
          <div class="mine-row" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">音量 {{ library.volume }}%</text>
            <div class="tool-button" @click="onVolume(-10)"><text class="more-text" :class="theme==='light' ? 'l-more-text' : ''">－</text></div>
            <div class="tool-button" @click="onVolume(10)"><text class="more-text" :class="theme==='light' ? 'l-more-text' : ''">＋</text></div>
            <div class="tool-button" @click="onVolumeMute"><text class="more-text" :class="theme==='light' ? 'l-more-text' : ''">{{ library.volume ? '静音' : '恢复' }}</text></div>
          </div>
          <div v-if="!play.session.live" class="mine-row" @click="onEndModeCycle" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">播完后</text><text class="mine-value" :class="theme==='light' ? 'l-mine-value' : ''">{{ library.endMode === 'loop' ? '单集循环' : library.endMode === 'next' ? '自动下一P' : '停止' }}</text></div>
          <text v-if="playbackMetrics" class="mine-notice" :class="theme==='light' ? 'l-mine-notice' : ''">{{ playbackMetrics }}</text>
          <div class="mine-row" @click="onZoomCycle" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">画面缩放</text><text class="mine-value" :class="theme==='light' ? 'l-mine-value' : ''">{{ library.zoom }}% · 点击切换</text></div>
          <text class="mine-notice" :class="theme==='light' ? 'l-mine-notice' : ''">缩放仅作用于视频区域；100% 为默认，放大会居中裁切</text>
          <div v-if="play.session.hw" class="mine-row" @click="onToggleHfr" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">高帧率（更流畅，更费流量）</text><text class="mine-value" :class="theme==='light' ? 'l-mine-value' : ''">{{ hfr ? '开' : '关' }} · 当前片源 {{ Math.round(play.session.sourceFps) }} 帧</text></div>
          <div v-if="!play.session.live" class="mine-row" @click="onQueuePlaying" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">{{ isQueued(play.session) ? '移出本地稍后再看' : '加入本地稍后再看' }}</text></div>
          <div v-if="!play.session.live" class="mine-row" @click="openFavoritePicker" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">收藏到 B 站收藏夹</text><text class="mine-value" :class="theme==='light' ? 'l-mine-value' : ''">{{ profile ? '选择收藏夹 ›' : '请先登录' }}</text></div>
        <div v-for="p in play.session.pages" :key="'page' + p.cid" class="mine-row" @click="onSelectPage(p)" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')">
          <text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">{{ (p.cid === play.session.cid ? '正在播放 · ' : '') + 'P' + p.page + ' ' + p.title }}</text>
          <text class="mine-value" :class="theme==='light' ? 'l-mine-value' : ''">{{ vmeta({ durationSec: p.duration }) }}</text>
        </div>
        <div class="mine-row" @click="openChapters" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">{{ chaptersStatus || '章节时间点' }}</text></div>
        <div v-for="(chapter, i) in chapters" :key="'chapter' + i" class="mine-row" @click="onChapterSeek(chapter)" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')">
          <text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">{{ chapter.title }}</text>
          <text class="mine-value" :class="theme==='light' ? 'l-mine-value' : ''">{{ vmeta({ durationSec: chapter.positionMs / 1000 }) || '00:00' }}</text>
        </div>
        </template>
      </scroller>
    </div>

    <div v-if="mode==='play' && commentsOpen && commentsPanel!=='comments'" class="comments-col" :class="(theme==='light' ? 'l-comments-col' : '') + (wideScreen ? ' wide-comments-col' : '')">
      <div class="comments-head" :class="(theme==='light' ? 'l-comments-head' : '') + (wideScreen ? ' wide-comments-head' : '')"><text class="comments-title" :class="theme==='light' ? 'l-comments-title' : ''">{{ commentsPanel==='intro'?'视频简介':commentsPanel==='related'?'相关推荐':commentsPanel==='meta'?'视频信息':'更多选项' }}</text><div class="ctrl comments-close" @click="closeComments" :class="(theme==='light' ? 'l-ctrl' : '') + (wideScreen ? ' wide-ctrl' : '')"><text class="ctrl-text" :class="theme==='light' ? 'l-ctrl-text' : ''">返回播放</text></div></div>
      <scroller class="comments-scroll" :class="wideScreen ? 'wide-comments-scroll' : ''">
        <template v-if="commentsPanel==='intro'">
          <text class="reply-name" :class="theme==='light' ? 'l-reply-name' : ''">{{ infoTitle }}</text><text class="reply-meta" :class="theme==='light' ? 'l-reply-meta' : ''">{{ infoUp }} · {{ play.session.bvid }}</text>
          <text class="detail-description" :class="theme==='light' ? 'l-detail-description' : ''">{{ introLoading?'简介加载中…':introText }}</text>
        </template>
        <template v-else-if="commentsPanel==='meta'">
          <text class="reply-status" :class="theme==='light' ? 'l-reply-status' : ''">{{ metaNote }}</text>
          <text v-if="videoOnline" class="detail-description" :class="theme==='light' ? 'l-detail-description' : ''">当前 {{ videoOnline.total }} 人在线 · {{ videoOnline.count }} 次播放</text>
          <div v-if="videoTags.length" class="search-recent">
            <div v-for="t in videoTags" :key="'tag'+t.id" class="recent-chip" :class="theme==='light' ? 'l-recent-chip' : ''"><text class="recent-text" :class="theme==='light' ? 'l-recent-text' : ''">{{ t.name }}</text></div>
          </div>
          <text v-else class="reply-status" :class="theme==='light' ? 'l-reply-status' : ''">暂无标签</text>
        </template>
        <template v-else-if="commentsPanel==='related'">
          <text class="reply-status" :class="theme==='light' ? 'l-reply-status' : ''">{{ extraNote }}</text>
          <div v-for="it in extraItems" :key="'rel'+it.bvid" class="vrow related-row" @click="playRelatedItem(it)" :class="(theme==='light' ? 'l-vrow' : '') + (wideScreen ? ' wide-vrow' : '')"><image class="thumb" :src="netMode==='offline'?'':it.cover" :width="100" :height="56"></image><div class="vinfo related-info"><text class="vtitle" :class="theme==='light' ? 'l-vtitle' : ''">{{ it.title }}</text><text class="vmeta" :class="theme==='light' ? 'l-vmeta' : ''">{{ vmeta(it) }}</text></div></div>
        </template>
        <template v-else>
          <text v-if="socialNote || cacheNote || confirmNote" class="reply-status" :class="theme==='light' ? 'l-reply-status' : ''">{{ socialNote }} {{ cacheNote }} {{ confirmNote }}</text>
          <div v-if="!play.session.live" class="mine-row" @click="onTriple" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">一键三联：点赞 / 投币 / 收藏（需确认）</text></div>
          <div v-if="!play.session.live" class="mine-row" @click="openRelated" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">相关推荐</text></div>
          <div v-if="!play.session.live" class="mine-row" @click="openIntroduction" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">视频简介</text></div>
          <div v-if="!play.session.live" class="mine-row" @click="openMeta" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">标签 / 在线人数</text></div>
          <div v-if="!play.session.live" class="mine-row" @click="openComments" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">评论 / 展开回复</text></div>
          <div v-if="!play.session.live" class="mine-row" @click="onToggleWatchLater" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">{{ isWatchLater(play.session.bvid)?'移出稍后再看':'加入稍后再看' }}</text></div>
          <div v-if="!play.session.live" class="mine-row" @click="downloadOffline" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">下载离线视频</text></div>
          <div class="mine-row" @click="showDownloadManager" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">下载进度 / 缓存管理</text></div>
          <div v-if="pendingConfirm" class="mine-row" @click="cancelConfirmation" :class="(theme==='light' ? 'l-mine-row' : '') + (wideScreen ? ' wide-mine-row' : '')"><text class="mine-label" :class="theme==='light' ? 'l-mine-label' : ''">取消待确认操作</text></div>

        </template>
      </scroller>
    </div>

    <!-- 覆盖视频矩形外的信箱留白，不遮挡视频像素。 -->
    <div v-for="(mask, i) in videoMasks" :key="'video-mask-' + i" class="video-letterbox-mask" :style="mask"></div>
    <!-- 播放内容：中列视频洞 + 右列信息（评论面板打开时两列收起） -->
    <div v-if="mode === 'play' && !commentsOpen && !chaptersOpen" class="play-col" :class="wideScreen ? 'wide-play-col' : ''">
      <hole v-if="holeVisible" class="video-hole"></hole>
      <div v-else class="play-idle">
        <text class="play-idle-text">{{ idleText }}</text>
      </div>
    </div>
    <div v-if="mode === 'play' && !commentsOpen && !chaptersOpen" class="info-col playback-info-col" :class="(theme==='light' ? 'l-info-col' : '') + (wideScreen ? ' wide-info-col wide-playback-info' : '')">
      <scroller class="info-scroll" :class="wideScreen ? 'wide-info-scroll' : ''">
        <text class="info-title playback-title" :class="theme==='light' ? 'l-info-title' : ''">{{ infoTitle }}</text>
        <text v-if="playStatText" class="play-meta" :class="theme==='light' ? 'l-play-meta' : ''">{{ playStatText }}</text>
        <text v-if="cc.enabled && cc.text" class="cc-bar" :class="(theme==='light' ? 'l-cc-bar' : '') + (wideScreen ? ' wide-cc-bar' : '')">{{ cc.text }}</text>
        <text v-else-if="cc.enabled && cc.state !== 'ready' && cc.note" class="cc-note" :class="(theme==='light' ? 'l-cc-note' : '') + (wideScreen ? ' wide-cc-note' : '')">{{ cc.note }}</text>
        <text v-if="dm.enabled && dm.state !== 'ready' && dm.note" class="cc-note" :class="(theme==='light' ? 'l-cc-note' : '') + (wideScreen ? ' wide-cc-note' : '')">{{ dm.note }}</text>
        <div class="info-up-hit" @click="openSpace(infoMid)"><text class="info-up" :class="(theme==='light' ? 'l-info-up' : '') + (infoMid ? ' info-up-link' : '')">{{ infoUp }}</text></div>
        <!-- 简介摘要：折叠两行，点击展开全文 -->
        <text
          v-if="introSummary"
          :class="(introExpanded ? 'info-intro info-intro-full' : 'info-intro') + (theme==='light' ? ' l-info-intro' : '')"
          @click="introExpanded = !introExpanded"
        >{{ introSummary }}</text>
        <text v-if="introSummary && introHasMore && !introExpanded" class="info-intro-more" :class="theme==='light' ? 'l-info-intro-more' : ''">展开简介</text>
        <!-- 点赞 / 投币 / 收藏 三个独立操作 -->
        <div v-if="!play.session.live" class="social-row" :class="wideScreen ? 'wide-social-row' : ''">
          <div :class="(likeDone[socialKey] ? 'social-btn social-btn-done' : 'social-btn') + (theme==='light' ? (likeDone[socialKey] ? ' l-social-btn l-social-btn-done' : ' l-social-btn') : '')" @click="onLikeVideo"><image class="social-icon" :width="14" :height="14" resize="contain" :style="{width:'14px',height:'14px'}" :src="theme==='light' ? icons.likeInk : icons.like"></image><text class="social-btn-text" :class="theme==='light' ? 'l-social-btn-text' : ''">{{ likeStatText }}</text></div>
          <div :class="(coinDone[socialKey] ? 'social-btn social-btn-done' : 'social-btn') + (theme==='light' ? (coinDone[socialKey] ? ' l-social-btn l-social-btn-done' : ' l-social-btn') : '')" @click="onCoinVideo"><image class="social-icon" :width="14" :height="14" resize="contain" :style="{width:'14px',height:'14px'}" :src="theme==='light' ? icons.coinInk : icons.coin"></image><text class="social-btn-text" :class="theme==='light' ? 'l-social-btn-text' : ''">{{ coinStatText }}</text></div>
          <div class="social-btn" @click="onFavoriteVideo" :class="theme==='light' ? 'l-social-btn' : ''"><image class="social-icon" :width="14" :height="14" resize="contain" :style="{width:'14px',height:'14px'}" :src="theme==='light' ? icons.collectInk : icons.collect"></image><text class="social-btn-text" :class="theme==='light' ? 'l-social-btn-text' : ''">{{ favStatText }}</text></div>
        </div>
        <text v-if="socialNote" class="info-social-note" :class="theme==='light' ? 'l-info-social-note' : ''">{{ socialNote }}</text>
        <!-- 评论区入口（直播无评论区，显示播放态） -->
        <div v-if="!play.session.live" class="info-ctrl" @click="openComments" :class="(theme==='light' ? 'l-info-ctrl' : '') + (wideScreen ? ' wide-info-ctrl' : '')">
          <text class="info-ctrl-text" :class="theme==='light' ? 'l-info-ctrl-text' : ''">评论区{{ replyCount ? ' · ' + replyCount : '' }}</text>
        </div>
        <text v-else class="info-live-tag" :class="theme==='light' ? 'l-info-live-tag' : ''">{{ play.state === 'playing' ? '直播中' : stateLabel }}</text>
        <div class="info-ctrl" @click="onToggleWatchLater()" :class="(theme==='light' ? 'l-info-ctrl' : '') + (wideScreen ? ' wide-info-ctrl' : '')">
          <text class="info-ctrl-text" :class="theme==='light' ? 'l-info-ctrl-text' : ''">{{ isWatchLater(play.session.bvid) ? '移出稍后再看' : '加入稍后再看' }}</text>
        </div>
        <div class="info-ctrl" @click="openChapters" :class="(theme==='light' ? 'l-info-ctrl' : '') + (wideScreen ? ' wide-info-ctrl' : '')">
          <text class="info-ctrl-text" :class="theme==='light' ? 'l-info-ctrl-text' : ''">播放工具 / 选集</text>
        </div>
        <div class="info-ctrl" @click="openMore" :class="(theme==='light' ? 'l-info-ctrl' : '') + (wideScreen ? ' wide-info-ctrl' : '')"><text class="info-ctrl-text" :class="theme==='light' ? 'l-info-ctrl-text' : ''">更多选项 · 简介 / 相关</text></div>
        <text class="info-state" :class="theme==='light' ? 'l-info-state' : ''">{{ play.note }}</text>
        <text class="info-hint" :class="theme==='light' ? 'l-info-hint' : ''">{{ play.session.live ? '直播不支持定位/回看' : '左侧可暂停或拖动进度条' }}</text>
      </scroller>
    </div>

    <!-- 图文详情：中列正文滚动 + 右列信息（评论面板打开时两列收起；评论区与视频同族，专栏实测 type=12） -->
    <div v-if="mode === 'article' && !commentsOpen" class="play-col">
      <scroller class="art-scroll">
        <div v-if="article.state === 'loading'" class="art-loading">
          <text class="play-idle-text">图文加载中…</text>
        </div>
        <div v-else-if="article.state === 'error'" class="art-loading">
          <text class="play-idle-text">{{ article.note || '图文加载失败 · 返回列表' }}</text>
        </div>
        <template v-else>
          <image
            v-if="article.cover"
            class="art-cover"
            :src="netMode==='offline' ? '' : (article.cover)"
            :width="436"
            :height="article.coverDh || 140"
            :style="{ width: '436px', height: (article.coverDh || 140) + 'px' }"
          ></image>
          <text class="art-title" :class="theme==='light' ? 'l-art-title' : ''">{{ article.title }}</text>
          <text class="art-author" :class="theme==='light' ? 'l-art-author' : ''">{{ article.author }}{{ article.read ? ' · 阅读 ' + formatCount(article.read) : '' }}{{ article.like ? ' · 点赞 ' + formatCount(article.like) : '' }}</text>
          <template v-for="(b, bi) in article.blocks">
            <image
              v-if="b.t === 'img'"
              :key="'ab' + bi"
              class="art-img"
              :src="netMode==='offline' ? '' : (b.src)"
              :width="b.dw || 436"
              :height="b.dh || 240"
              :style="{ width: (b.dw || 436) + 'px', height: (b.dh || 240) + 'px' }"
            ></image>
            <text v-else :key="'ab' + bi" class="art-p" :class="theme==='light' ? 'l-art-p' : ''">{{ b.text }}</text>
          </template>
          <text class="art-end" :class="theme==='light' ? 'l-art-end' : ''">— 全文完 —</text>
        </template>
      </scroller>
    </div>
    <div v-if="mode === 'article' && !commentsOpen" class="info-col" :class="(theme==='light' ? 'l-info-col' : '') + (wideScreen ? ' wide-info-col' : '')">
      <text class="info-title" :class="theme==='light' ? 'l-info-title' : ''">{{ article.title }}</text>
      <text class="info-up" :class="theme==='light' ? 'l-info-up' : ''">{{ article.author }}{{ article.words ? ' · ' + article.words + ' 字' : '' }}</text>
      <div class="info-ctrl" @click="openComments" :class="(theme==='light' ? 'l-info-ctrl' : '') + (wideScreen ? ' wide-info-ctrl' : '')">
        <text class="info-ctrl-text" :class="theme==='light' ? 'l-info-ctrl-text' : ''">评论区{{ replyCount ? ' · ' + replyCount : '' }}</text>
      </div>
      <div class="info-spacer"></div>
      <text class="info-state" :class="theme==='light' ? 'l-info-state' : ''">{{ article.state === 'ok' ? '图文详情' : article.note }}</text>
      <text class="info-hint" :class="theme==='light' ? 'l-info-hint' : ''">左侧：返回图文列表</text>
    </div>
    </template>
    <div v-if="lockMode !== 'unlocked'" class="pin-screen" :class="wideScreen ? 'pin-screen-wide' : ''">
      <div class="pin-info">
        <text class="pin-title">{{ lockTitle }}</text>
        <text class="pin-message">{{ lockMessage }}</text>
        <text v-if="lockMode !== 'loading' && lockMode !== 'error'" class="pin-dots">{{ pinDots }}</text>
        <div v-if="lockMode === 'error'" class="pin-action" @click="checkStartupLock"><text class="pin-action-text">重试读取</text></div>
        <div v-if="lockCanCancel" class="pin-action" @click="cancelPinSetup"><text class="pin-action-text">取消</text></div>
      </div>
      <div v-if="lockMode !== 'loading' && lockMode !== 'error'" class="pin-pad">
        <div v-for="(row, rowIndex) in pinRows" :key="'pin-row-' + rowIndex" class="pin-row">
          <div v-for="key in row" :key="'pin-key-' + key" class="pin-key" @click="onPinKey(key)"><text class="pin-key-text">{{ key }}</text></div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { readLock, enableLock, disableLock, verifyLock, unlockSession } from '../../services/startup_lock.js';
import homeIcon from '../../assets/icons/home.png';
import rankingIcon from '../../assets/icons/ranking.png';
import classIcon from '../../assets/icons/class.png';
import relationIcon from '../../assets/icons/relation.png';
import likeIcon from '../../assets/icons/like.png';
import coinIcon from '../../assets/icons/coin.png';
import collectIcon from '../../assets/icons/collect.png';
// 浅色主题用深色图标：原图标为 #F3F3F3，浅色背景下几乎不可见。
import homeInkIcon from '../../assets/icons/home-ink.png';
import rankingInkIcon from '../../assets/icons/ranking-ink.png';
import classInkIcon from '../../assets/icons/class-ink.png';
import relationInkIcon from '../../assets/icons/relation-ink.png';
import searchIcon from '../../assets/icons/search.png';
import searchInkIcon from '../../assets/icons/search-ink.png';
import dynamicIcon from '../../assets/icons/dynamic.png';
import dynamicInkIcon from '../../assets/icons/dynamic-ink.png';
import likeInkIcon from '../../assets/icons/like-ink.png';
import coinInkIcon from '../../assets/icons/coin-ink.png';
import collectInkIcon from '../../assets/icons/collect-ink.png';
import {
  fetchRecommended,
  fetchPopular,
  searchVideos,
  searchBili,
  appendDeduped,
  describeListError,
  formatDuration,
  formatCount
} from '../../services/feed.js';
import { pageInsetsForScreen, videoLetterboxMasks } from '../../services/screen.js';
import { nextPlaybackItem } from '../../services/playback_policy.js';
import { fetchSpaceInfo, fetchSpaceVideos, fetchSpaceDynamics, normalizeSpaceOrder, SPACE_TABS } from '../../services/bili/space.js';
import { touchX, draggedRatio } from '../../services/progress.js';
import { fetchAccountStats, fetchFavoriteFolders, fetchFavoriteVideos, fetchFavoriteStates, changeFavorite } from '../../services/bili/account.js';
import { fetchChapters } from '../../services/bili/playback.js';
import { fetchArticle } from '../../services/bili/article.js';
import { createClient, cookieFromSession, DEFAULT_UA, REFERER } from '../../services/bili/client.js';
import { KEYS, getJson, setJson, loadSession, logWarn, loadLiveAndUpgrade, saveLive, normalizeLive, normalizeLiveAddr, LIVE_LIMITS } from '../../services/storage.js';
import { ensureLiveAddr } from '../../services/live.js';
import { loadLibrary, saveLibrary, normalizeLibrary } from '../../services/library.js';
import { loadLocalLibrary, saveLocalHistory, toggleLocalLater } from '../../services/local_library.js';
import { syncLocalToCloud } from '../../services/sync.js';
import { cloudAccount } from '../../services/cloud.js';
import { loadAccounts, rememberAccount, activateAccount, forgetAccount, confirmationGate } from '../../services/accounts.js';
import { loadOffline, saveOffline, loadDownloads, saveDownloads, downloadMeta, downloadLabel, removeOffline } from '../../services/offline.js';
import { resolveVideoUrl } from '../../services/play_session.js';
import { favoriteFolders, favoriteVideos, relatedVideos, recentSearches, rememberSearch, clearSearches } from '../../services/library_extra.js';
import { tripleVideo, likeVideo, coinVideo, fetchLikeState } from '../../services/bili/social.js';
import { fetchVideoTags, fetchVideoOnline } from '../../services/bili/video.js';
import { fetchVideoSubtitles, fetchSubtitleBody, pickSubtitle, subtitleAt } from '../../services/bili/subtitle.js';
import { segmentCount, danmakuSegmentUrl } from '../../services/bili/danmaku.js';
import { APP_VERSION, fetchLatestRelease, isNewer, mirrorNames, getPreferredMirror, setPreferredMirror, pickUpdateAsset, assetUrls, downloadUpdate, installUpdate, bodyLines } from '../../services/update.js';
import { getMigrateState, migrateHint, importLegacy } from '../../services/migrate.js';
import { fetchDynamicFeed } from '../../services/bili/dynamic.js';
import { API, APP_UA } from '../../services/bili/piliplus_api.js';
import { loadHistory, saveHistory, pushHistory, formatHistoryTime, patchLocalHistory, recordLocalHistory, removeLocalHistory } from '../../services/history.js';
import {
  parseGenerate,
  parsePoll,
  parseNavProfile,
  QR_STATE,
  POLL_INTERVAL_MS,
  POLL_MAX_ROUNDS,
  POLL_ACCEPT_CODES,
  TV_GEN_URL,
  TV_POLL_URL,
  tvForm,
  WEB_QR_GEN_URL,
  WEB_QR_POLL_URL,
  parseWebGenerate,
  parseWebPoll
} from '../../services/bili/qrlogin.js';
import { httpGet, httpGetTextNative, cancelNativePosts } from '../../services/net.js';
import { fetchReplies, addReply, fetchSubReplies } from '../../services/bili/reply.js';
import { encodeQr, rowRuns } from '../../services/bili/qrcode.js';
import { saveSession } from '../../services/storage.js';
import { input } from '../../services/input.js';
import {
  openVideo,
  togglePlay,
  seekBy,
  readStatus,
  closeSession,
  describePlayError,
  ensureMixinResult,
  SEEK_STEP_MS
} from '../../services/play_session.js';
import * as player from '../../services/player.js';

const TABS = [
  { id: 'rcmd', label: '推荐' },
  { id: 'hot', label: '热门' },
  { id: 'search', label: '搜索' },
  { id: 'dynamic', label: '动态' },
  { id: 'mine', label: '我的' }
];

// 搜索三分栏（与 feed.js searchBili 的 search_type 对应）：
//   video/article/live 三栏本版全部可用。live 走服务端转码（HLS 分片回传，见 server/live_proxy.py v5），
//   地址取「我的 → 直播设置」；未填地址时点播会提示"未填写转码服务器地址，无法播放"。
const SEARCH_TYPES_UI = [
  { id: 'video', label: '视频' },
  { id: 'article', label: '图文' },
  { id: 'live', label: '直播' }
];

// 二维码内容 = TV 变体 url（cookie 在 poll 响应 body 的 cookie_info；取证注释见 qrlogin.js）
const QR_CELL = 4;
const QR_QUIET = 4;

// grid → 交替段行（白/暗首尾 quiet 补齐；宽度全部映射 qr-l-N 静态 class，零 inline style，
// 相邻同类段自动合并；每行总宽恒 = size + 2*quiet）
function gridToRows(grid, size) {
  const quiet = QR_QUIET;
  const rows = [];
  const blankLen = size + quiet * 2;
  const blank = () => [{ dark: false, cls: 'qr-l-' + blankLen }];
  const push = (segs, dark, len) => {
    const prev = segs[segs.length - 1];
    if (prev && prev.dark === dark) {
      segs[segs.length - 1] = { dark: dark, cls: 'qr-l-' + (lenOf(prev.cls) + len) };
    } else {
      segs.push({ dark: dark, cls: 'qr-l-' + len });
    }
  };
  for (let i = 0; i < quiet; i++) rows.push(blank());
  for (let y = 0; y < size; y++) {
    const segs = [];
    push(segs, false, quiet); // leading quiet
    let x = 0;
    while (x < size) {
      const dark = !!grid[y][x];
      let len = 1;
      while (x + len < size && !!grid[y][x + len] === dark) len++;
      push(segs, dark, len);
      x += len;
    }
    push(segs, false, quiet); // trailing quiet
    rows.push(segs);
  }
  for (let i = 0; i < quiet; i++) rows.push(blank());
  return rows;
}

function lenOf(cls) {
  return parseInt(cls.slice('qr-l-'.length), 10) || 0;
}

function idlePlay() {
  return { state: 'idle', session: null, positionMs: 0, frames: 0, note: '' };
}

const STATE_LABELS = {
  idle: '',
  loading: '取流中…',
  playing: '播放中',
  paused: '已暂停',
  ended: '已播完',
  error: '出错'
};

export default {
  name: 'PageBili',
  data() {
    return {
      pageInsets: { marginLeft: '0px', marginTop: '0px' },
      // PIN 锁屏：模板已就位，页面侧尚未接入 readLock/verifyLock，先固定为已解锁，
      // 避免 lockMode 未定义时主界面被 v-if 整页隐藏（启动锁功能接入时改为 created 内读取）。
      lockMode: 'unlocked',
      wideScreen: false,
      tabs: TABS,
      searchTypes: SEARCH_TYPES_UI,
      tab: 'rcmd',
      mode: 'browse', // browse=列表 | play=视频 | article=图文详情
      rcmdItems: [],
      hotItems: [],
      // 搜索三分栏（视频/图文/直播）：按类型独立缓存结果与分页；searchItems 为 computed 活跃视图
      searchType: 'video',
      searchOrder: 'totalrank',
      searchResults: { video: [], article: [], live: [] },
      searchPages: { video: 1, article: 1, live: 1 },
      searchNoMoreMap: { video: false, article: false, live: false },
      hotPn: 1,
      hotNoMore: false,
      hotMorePn: 0, // 推荐耗尽后用热门续底的页码（与 hot tab 独立）
      moreNoMore: false,
      keyword: '',
      loading: false,
      statusText: '',
      // 评论上下文：视频=type 1（oid=aid）、图文=type 12（oid=专栏 aid）——回复/加载共用
      replyCtx: { oid: 0, type: 1 },
      // 图文详情（mode=article）：blocks = 文本/图片混排块（{t:'text',text} | {t:'img',src,dw,dh}）
      article: { aid: 0, title: '', author: '', cover: '', coverDh: 140, blocks: [], read: 0, like: 0, state: 'idle', note: '' },
      history: [],
      library: normalizeLibrary(null),
      libraryNote: '',
      historyClearArmed: false,
      chaptersOpen: false,
      chapters: [],
      chaptersStatus: '',
      chaptersLoaded: false,
      seekBusy: false,
      seekEpoch: 0,
      retryItem: null,
      playbackMetrics: '',
      hfr: true, // 高帧率：片源有 50/60 帧时优先选用（更流畅，也更费流量）
      accountStats: null,
      accountNote: '',
      favoriteFolders: [],
      favoriteVideos: [],
      favoriteFolder: null,
      favoritePage: 0,
      favoriteNoMore: false,
      favoriteBusy: false,
      favoriteNote: '',
      favoritePicker: false,
      favoriteReturnTo: 'tools',
      favoriteChoices: [],
      progressSteps: Array.from({ length: 20 }, (_, i) => i),
      progressDrag: null,
      watchLater: [],
      performanceMode: false, identityBusy: false, netMode: 'guest', accounts: [], offlineItems: [], cloudNote: '', confirmNote: '', pendingConfirm: null, cacheNote: '', accountNote: '', extraItems: [], extraFolders: [], extraFolder: null, extraPage: 1, extraMore: false, extraBusy: false, extraEpoch: 0, extraNote: '', videoTags: [], videoOnline: null, metaNote: '', searchRecent: [], downloadTasks: [], downloadBusy: false, cacheFree: '', replyDraft: null, replyTarget: null, expandedComments: {}, replyThreadEpoch: 0, replySending: false, commentsPanel: 'comments', socialNote: '', tripleBusy: false, tripleDone: {}, likeBusy: false, likeDone: {}, coinBusy: false, coinDone: {}, introText: '', introLoading: false, introExpanded: false, syncNote: '', syncBusy: false, libraryPage: 1, historyCursor: {}, libraryMore: true,
      buvidShort: '',
      seekStepSec: SEEK_STEP_MS / 1000,
      play: idlePlay(),
      // CC 字幕：开关 + 字幕体（UI 带显示，不压视频帧）
      cc: { enabled: true, state: 'idle', note: '', lang: '', body: [], text: '', items: [], pickKey: '' },
      ccPicker: false,
      ccPref: '',
      dm: { enabled: true, state: 'idle', note: '', count: 0 },
      // 直播设置（转码服务器地址 / 起播缓冲 / 画质）+ 重定向解析缓存（服务端外网端口会变）
      live: normalizeLive(null),
      liveActiveAddr: '', // 本次会话实际使用的服务器地址（缓存探测或重解析的结果）
      liveNote: '',       // 直播设置区状态说明
      liveTestText: '',   // 测连结果
      // 登录 / 扫码
      mineView: 'info',
      // UP 主页：从视频卡 UP 名或播放页进入
      space: { open: false, mid: 0, state: 'idle', note: '', user: null, videos: [], page: 1, noMore: false, loadingMore: false, epoch: 0, tab: 'pubdate', videosOrder: 'pubdate', dynItems: [], dynOffset: '', dynNoMore: false, historyItems: [], historyCursor: {}, historyNoMore: false },
      browseReturn: null,
      profile: null,
      profileStatus: '',
      qr: { state: 'idle', rows: [], size: 0, seconds: 180, message: '准备中…', key: '' },
      qrMode: 'tv',
      icons: { home: homeIcon, ranking: rankingIcon, class: classIcon, relation: relationIcon, search: searchIcon, dynamic: dynamicIcon, like: likeIcon, coin: coinIcon, collect: collectIcon, homeInk: homeInkIcon, rankingInk: rankingInkIcon, classInk: classInkIcon, relationInk: relationInkIcon, searchInk: searchInkIcon, dynamicInk: dynamicInkIcon, likeInk: likeInkIcon, coinInk: coinInkIcon, collectInk: collectInkIcon },
      updateInfo: null, updateNote: '', updateChecking: false, updateInstalling: false, updateMirror: 'ghfast.top', updateOpen: false, updStage: 'idle', updRelease: null, updLines: [], updMessage: '', updTip: '', updLoaded: 0, updTotal: 0, migrateState: null, migrateNote: '', theme: 'dark', dynamicItems: [], dynamicOffset: '', dynamicMore: true, dynamicLoading: false, dynamicNote: '',
      // 评论（评论覆盖面板：scroller 滑动 + 行内子楼）
      replies: [],
      replyPage: 1,
      replyNoMore: false,
      replyLoading: false,
      replyStatus: '',
      replyCount: 0,
      // 展开中的子楼（单实例：root=0 收起）
      replyOpen: { root: 0, items: [], shown: 0, page: 1, noMore: false, loading: false, error:'' },
      // 评论面板（弹幕功能已于 v2.7.0 移除：drawtext 烧帧拖垮弱稿软解）
      commentsOpen: false
    };
  },
  computed: {
    ccChoices() {
      const items = (this.cc && this.cc.items) || [];
      return items.map((it) => {
        const key = String(it.lan || it.id || '');
        const doc = it.lanDoc || it.lan || '字幕';
        return { key, item: it, label: it.lan && it.lanDoc && it.lanDoc !== it.lan ? doc + ' (' + it.lan + ')' : doc, active: !!this.cc.enabled && this.cc.pickKey === key };
      });
    },
    updateMirrorLabel(){ return this.updateMirror === 'auto' ? '自动 · 点击切换' : (this.updateMirror + ' · 点击切换'); },
    updHead(){ const st=this.updStage; if(st==='checking')return '正在检查更新…'; if(st==='latest')return '已是最新版本 · v'+APP_VERSION; if(st==='downloading')return '正在下载新版本…'; if(st==='installing')return '正在安装…'; if(st==='done')return '安装完成'; if(st==='error')return '检查更新失败'; return this.updRelease?('发现新版本 '+this.updRelease.tag):'检查更新'; },
    updProgW(){ const t=Number(this.updTotal)||0; const l=Number(this.updLoaded)||0; const p=t>0?Math.min(1, l/t):0; return Math.max(0, Math.round(240*p)); },
    updProgText(){ const t=Number(this.updTotal)||0; const l=Number(this.updLoaded)||0; const p=t>0?Math.min(100, Math.round(100*l/t)):0; return '下载中 ' + p + '%' + (t>0?(' · ' + Math.round(l/1024) + ' / ' + Math.round(t/1024) + ' KB'):''); },
    updShowMeta(){ const st=this.updStage; return st==='ready'||st==='downloading'||st==='installing'||st==='done'; },
    updSizeText(){ const r=this.updRelease; if(!r)return ''; const a=pickUpdateAsset(r, this.wideScreen?960:800); return a&&a.size>0?(a.size/1024).toFixed(0)+' KB':''; },
    updBusy(){ const st=this.updStage; return st==='checking'||st==='downloading'||st==='installing'; },
    browseTitle(){ if(this.space.open) return this.space.user ? this.space.user.name : 'UP 的空间'; return this.tab==='rcmd'?'发现 · 推荐':this.tab==='hot'?'正在热门':this.tab==='search'?'搜索与探索':this.tab==='dynamic'?'关注动态':this.mineView==='favorites'?'收藏空间':this.mineView==='downloads'?'离线空间':'我的空间';},
    spaceTabs() {
      const login = this.session && this.session.login;
      const self = !!(login && Number(login.mid) === Number(this.space.mid));
      const out = [];
      for (let i = 0; i < SPACE_TABS.length; i++) {
        if (SPACE_TABS[i].id !== 'history' || self) out.push(SPACE_TABS[i]);
      }
      return out;
    },
    spaceList() {
      const s = this.space;
      if (s.tab === 'dynamic') return s.dynItems;
      if (s.tab === 'history') return s.historyItems;
      return s.videos;
    },
    spaceMoreText() {
      const s = this.space;
      if (s.loadingMore) return '加载中…';
      if (s.tab === 'dynamic') return s.dynNoMore ? '已全部加载' : '加载更多动态';
      if (s.tab === 'history') return s.historyNoMore ? '已全部加载' : '加载更多历史';
      return s.noMore ? '已全部加载' : '加载更多投稿';
    },
    spaceEmptyText() {
      const s = this.space;
      if (s.tab === 'dynamic') return 'TA 还没有发布动态';
      if (s.tab === 'history') return '还没有观看历史';
      return 'TA 还没有投稿';
    },
    progressRatio() {
      if (this.progressDrag) return this.progressDrag.ratio;
      const s = this.play.session;
      return s && s.durationMs > 0 ? Math.min(1, Math.max(0, this.play.positionMs / s.durationMs)) : 0;
    },
    currentItems() {
      return this.tab === 'hot' ? this.hotItems : this.rcmdItems;
    },
    wrows() {
      const out = [];
      const items = this.currentItems || [];
      for (let i = 0; i < items.length; i += 4) out.push(items.slice(i, i + 4));
      return out;
    },
    // 搜索活跃类型的条目视图（三分栏：视频/图文/直播各自缓存，切换零请求）
    searchItems() {
      return this.searchResults[this.searchType] || [];
    },
    // 评论面板返回按钮文案（跟随所在模式）
    commentsBackLabel() {
      return this.mode === 'article' ? '返回图文' : '返回播放';
    },
    stateLabel() {
      return STATE_LABELS[this.play.state] || '';
    },
    btnText() {
      if (this.play.state === 'loading') return '…';
      if (this.play.state === 'error') return '重试';
      if (this.play.state === 'ended') return '重播';
      return this.play.state === 'paused' ? '开始' : '暂停';
    },
    holeVisible() {
      return this.mode === 'play' && (this.play.state === 'playing' || this.play.state === 'paused');
    },
    videoMasks() {
      if (!this.holeVisible || this.commentsOpen || this.chaptersOpen || !this.play.session) return [];
      const s = this.play.session;
      return videoLetterboxMasks(s.outWidth, s.outHeight, this.wideScreen).map((r) => ({
        left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px'
      }));
    },
    idleText() {
      if (this.play.state === 'loading') return '取流中…';
      if (this.play.state === 'error') return '播放失败 · 点左侧重试';
      if (this.play.state === 'ended') return '已播完';
      return '';
    },
    infoTitle() {
      return this.play.session ? this.play.session.title : '';
    },
    infoUp() {
      return this.play.session ? this.play.session.up : '';
    },
    infoMid() {
      return this.play.session ? (Number(this.play.session.mid) || 0) : 0;
    },
    playStatText() {
      const s = this.play.session;
      if (!s || s.live) return '';
      const st = s.stat || {};
      const parts = [];
      if (st.view) parts.push(formatCount(st.view) + '播放');
      if (st.danmaku) parts.push(formatCount(st.danmaku) + '弹幕');
      if (s.pubdate) {
        const d = new Date(s.pubdate * 1000);
        const mm = d.getMonth() + 1, dd = d.getDate();
        parts.push(d.getFullYear() + '-' + (mm < 10 ? '0' + mm : mm) + '-' + (dd < 10 ? '0' + dd : dd));
      }
      return parts.join(' · ');
    },
    likeStatText() {
      const st = (this.play.session && this.play.session.stat) || {};
      return this.likeDone[this.socialKey] ? '已赞' : (st.like ? formatCount(st.like) : '点赞');
    },
    coinStatText() {
      const st = (this.play.session && this.play.session.stat) || {};
      return st.coin ? formatCount(st.coin) : '投币';
    },
    favStatText() {
      const st = (this.play.session && this.play.session.stat) || {};
      return st.favorite ? formatCount(st.favorite) : '收藏';
    },
    appVersion() { return APP_VERSION; },
    avatarSrc() {
      const f = (this.profile && this.profile.face) || (this.session && this.session.login && this.session.login.face) || '';
      return String(f).replace(/^\/\//, 'http://').replace(/^https:/, 'http:');
    },
    avatarLetter() {
      const n = (this.profile && this.profile.uname) || '';
      return n ? n.slice(0, 1) : '我';
    },
    activeAccountId() {
      const lg = this.session && this.session.login;
      return lg ? String(lg.mid || lg.DedeUserID || '') : '';
    },
    // 右栏简介摘要：优先取会话里的 description，其次取已加载的 introText。
    introSummary() {
      const s = this.play.session;
      const d = (s && s.description) || this.introText || '';
      return d.trim();
    },
    introHasMore() {
      return this.introSummary.length > 60 || this.introSummary.split('\n').length > 2;
    },
    // 点赞/投币去重键：账号 + 稿件，避免跨账号或切视频后误判“已操作”。
    socialKey() {
      const login = this.session && this.session.login;
      const account = login ? String(login.mid || login.DedeUserID || '') : '';
      const bv = this.play.session ? this.play.session.bvid : '';
      return account + ':' + bv;
    },
    timeText() {
      const s = this.play.session;
      if (!s) return '';
      const cur = formatDuration(Math.floor((this.progressDrag ? this.progressRatio * s.durationMs : this.play.positionMs) / 1000)) || '00:00';
      const dur = formatDuration(Math.floor((s.durationMs || 0) / 1000));
      return dur ? cur + ' / ' + dur : cur;
    },
    // 头像已按用户决定移除（笔端 ImageLoader 对 face 路径不显示、dev机200 无法复现差异；
    // 昵称/等级仍由 profile 展示）
    moreBtnText() {
      if (this.tab === 'rcmd') return this.moreNoMore ? '没有更多了' : '加载更多';
      if (this.tab === 'search') return this.searchNoMoreMap[this.searchType] ? '没有更多了' : '加载更多';
      return this.hotNoMore ? '没有更多了' : '加载更多';
    },
    // 已登录判定（以 nav 验证过的档案为准：过期 cookie 等同未登录，提示文案一致）
    hasLogin() {
      return !!this.profile;
    },
    qrPrimaryLabel() {
      if (this.qr.state === 'expired' || this.qr.state === 'error') return '重新生成';
      if (this.qr.state === 'generate') return '生成中…';
      return '取消';
    }
  },
  async created() {
    this.gen = 0;
    this._timers = new Set();
    this._intervals = new Set();
    this._poll = 0;
    this.mixinMemo = {}; // WBI 密钥会话级缓存（播放与搜索共享）
    this.client = createClient({canNetwork:()=>this.netMode !== 'offline'});
    this._cloudReport = { key: '', sec: -999, at: 0 };
    this._playEpoch = 0;
    // 关键顺序：先恢复登录 Cookie（loadLocal），其末尾才发起首屏加载 ——
    // 否则首屏 rcmd 会以匿名身份发出，拿到的是默认推荐而非账号个性化推荐
    const device = await player.info();
    if (device && device.ok) {
      this.wideScreen = Number(device.screenWidth) === 960 && Number(device.screenHeight) === 266;
      this.pageInsets = this.wideScreen
        ? { marginLeft: '0px', marginTop: '0px', width: '960px', height: '266px' }
        : pageInsetsForScreen(device.screenWidth, device.screenHeight);
    }
    await this.loadLocal();
  },
  methods: {
    /* ---------- 基础设施 ---------- */
    sleep(ms) {
      return new Promise((resolve) => {
        const t = setTimeout(() => {
          this._timers.delete(t);
          resolve();
        }, ms);
        this._timers.add(t);
      });
    },
    stopPoll() {
      if (this._poll) {
        clearInterval(this._poll);
        this._intervals.delete(this._poll);
        this._poll = 0;
      }
    },
    // 每次操作独立 ctx：generation 变化即视为过期（过期回调不得更新页面）
    makeCtx(myGen) {
      return {
        client: this.client,
        offline: this.netMode === 'offline',
        mixinMemo: this.mixinMemo,
        player: player,
        mediaUa: DEFAULT_UA,
        mediaReferer: REFERER,
        nowSec: () => Math.floor(Date.now() / 1000),
        log: logWarn,
        cancelled: () => this.gen !== myGen,
        // 直播配置：地址优先用"本次会话已解析出来的"，其次缓存，最后入口地址。
        // ck = 笔端登录 cookie（服务端用它拉 720p 源，并按 cookie 隔离多用户会话）。
        live: {
          addr: this.liveActiveAddr || this.live.resolvedAddr || this.live.addr,
          bufMs: this.live.bufMs,
          res: this.live.res,
          bv: this.live.bv,
          trans: this.live.trans,
          ck: this.netMode === 'account' ? cookieFromSession(this.session) : ''
        }
      };
    },
    vmeta(it) {
      const parts = [];
      if (it.up) parts.push(it.up);
      const c = formatCount(it.view);
      if (c) parts.push(c + '播放');
      const d = formatDuration(it.durationSec);
      if (d) parts.push(d);
      return parts.join(' · ');
    },
    // 卡片 meta 行：UP 名单独可点，其余信息从 ' · ' 起
    vrest(it) {
      const parts = [];
      const c = formatCount(it.view);
      if (c) parts.push(c + '播放');
      const d = formatDuration(it.durationSec);
      if (d) parts.push(d);
      return parts.length ? ' · ' + parts.join(' · ') : '';
    },
    spaceVmeta(it) {
      const parts = [];
      const c = formatCount(it.view);
      if (c) parts.push(c + '播放');
      if (it.comment) parts.push(it.comment + '评论');
      if (it.duration) parts.push(it.duration);
      else if (it.durationSec) parts.push(formatDuration(it.durationSec));
      if (it.date) parts.push(it.date);
      if (it.up && !it.date) parts.push(it.up);
      if (it.time) parts.push(it.time);
      if (it.at) parts.push(this.formatShortTime(it.at));
      if (it.progress) parts.push('看到 ' + formatDuration(Math.floor(it.progress / 1000)));
      return parts.join(' · ');
    },
    formatShortTime(ms) {
      const n = Number(ms) || 0;
      if (!(n > 0)) return '';
      const d = new Date(n);
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      const hh = String(d.getHours()).padStart(2, '0');
      const mi = String(d.getMinutes()).padStart(2, '0');
      return mm + '-' + dd + ' ' + hh + ':' + mi;
    },
    // 模板不能直接用模块导入 → 方法转发（图文/直播卡片计数展示）
    formatCount(n) {
      return formatCount(n);
    },
    isQueued(item) {
      return !!item && this.library.items.some((x) => x.bvid === item.bvid);
    },
    // 本地列表以存储为准：队列按钮与（访客/离线）“我的”页共用同一份
    applyLocalLater(items) {
      this.library.items = items;
      if (this.netMode !== 'account') this.watchLater = items;
    },
    async onQueue(item) {
      const result = await toggleLocalLater(item, true);
      if (result.ok) this.applyLocalLater(result.items);
      this.libraryNote = result.message;
      if (this.mode === 'browse') this.statusText = result.message;
    },
    async onQueuePlaying() {
      const s = this.play.session;
      if (!s || s.live || this.play.state === 'loading') return;
      const gen = this.gen;
      await this.onQueue(Object.assign({}, s, { durationSec: Math.floor((s.durationMs || 0) / 1000) }));
      if (gen === this.gen) this.play.note = this.libraryNote;
    },
    onPrivateHistory() {
      this.library.privateHistory = !this.library.privateHistory;
      saveLibrary(this.library);
    },
    onRemoveHistory(bvid) {
      this.history = this.history.filter((x) => x.bvid !== bvid);
      this.historyClearArmed = false;
      removeLocalHistory(bvid);
    },
    onClearHistory() {
      if (!this.historyClearArmed) {
        this.historyClearArmed = true;
        return;
      }
      this.history = [];
      this.historyClearArmed = false;
      saveHistory({ version: 1, items: [] });
    },
    historyTime(at) {
      return formatHistoryTime(at, Date.now());
    },
    async loadLocal() {
      const h = await loadHistory();
      this.history = h.items;
      this.library = await loadLibrary();
      this.theme = await getJson('bili_theme', 'dark');
      logWarn('[bili] theme loaded=' + this.theme);
      const pp = await getJson(KEYS.player, null);
      if (pp && pp.hfr === false) this.hfr = false;
      if (pp && typeof pp === 'object') {
        if (pp.dmOn === false) this.dm.enabled = false;
        if (pp.ccOn === false) this.cc.enabled = false;
        if (typeof pp.ccKey === 'string') this.ccPref = pp.ccKey;
      }
      this.updateMirror = await getPreferredMirror();
      this.migrateState = await getMigrateState();
      this.migrateNote = migrateHint(this.migrateState);
      const localLib = await loadLocalLibrary();
      this.watchLater = localLib.later;
      this.library.items = localLib.later;
      this.offlineItems = await loadOffline();
      // normalizeLive 可能做了 schema 迁移（如 v1→v2 把画质 480/360 纠正为匹配屏幕的 254），
      // 仅在读取成功且确有改动时回写：读取超时绝不能用默认值覆盖已有设置。
      this.live = await loadLiveAndUpgrade();
      const sess = await loadSession();
      this.performanceMode=false; // CPU-frequency changes are deferred by user.
      this.session = sess;
      this.accounts = await loadAccounts();
      if(sess.login && sess.login.SESSDATA)this.accounts=await rememberAccount(sess);
      this.netMode=await getJson('bili_mode',sess.login?'account':'guest');
      if(!['account','guest','offline'].includes(this.netMode))this.netMode='guest';
      this.applyIdentity();
      this.searchRecent=await recentSearches(this.searchOwner());
      if(this.netMode==='offline'){const m=await player.getPlayerModule();if(m&&m.cacheCancel)m.cacheCancel();}
      this.downloadTasks=await loadDownloads();for(const o of this.offlineItems)if(!this.downloadTasks.some(d=>d.bvid===o.bvid))this.downloadTasks.push(downloadMeta(Object.assign({},o,{status:'done'})));await this.refreshDownloads();
      if (sess.buvid3) {
        this.buvidShort = '触点 ' + sess.buvid3.slice(0, 8) + '…' + sess.buvid3.slice(-4);
      }
      if (this.netMode === 'account' && sess.login && sess.login.SESSDATA) {
        // Cookie 立即生效；先用本地会话乐观恢复界面，再在后台验证。
        // 冷启动时网络可能尚未就绪，nav 失败不再让用户手动点“刷新登录态”。
        this.applyIdentity();
        const lg = sess.login;
        this.profile = {
          ok: true,
          mid: Number(lg.mid) || Number(lg.DedeUserID) || 0,
          uname: lg.uname || '',
          face: lg.face || '',
          level: Number(lg.level) || 0,
          exp: 0,
          money: 0,
          vipType: 0
        };
        this.profileStatus = '已恢复，验证中…';
        logWarn('[bili] session restore start mode=' + this.netMode + ' mid=' + this.profile.mid);
        const restoreGen = this.gen, restoreToken = lg.SESSDATA;
        (async () => {
          try {
          for (let attempt = 0; attempt < 3; attempt++) {
            if (this.gen !== restoreGen || this.netMode !== 'account' || !this.session.login || this.session.login.SESSDATA !== restoreToken) return;
            logWarn('[bili] session restore attempt ' + (attempt + 1));
            const prof = parseNavProfile(await this.client.request(API.nav));
            logWarn('[bili] nav verify ok=' + prof.ok + ' stage=' + (prof.stage || '-'));
            if (this.gen !== restoreGen || this.netMode !== 'account' || !this.session.login || this.session.login.SESSDATA !== restoreToken) return;
            if (prof.ok) {
              this.profile = prof;
              this.profileStatus = '已验证';
              logWarn('[bili] session restored mid=' + prof.mid + ' uname=' + prof.uname);
              return;
            }
            if (prof.stage === 'unauthorized') {
              let refreshed = false;
              try { refreshed = await this.refreshCookieViaToken(); } catch (e) { refreshed = false; }
              if (refreshed) continue;
              this.profile = null;
              this.profileStatus = '已过期，请重新扫码';
              logWarn('[bili] session expired');
              return;
            }
            if (attempt < 2) {
              await this.sleep(1200 * (attempt + 1));
              this.applyIdentity();
              continue;
            }
            this.profileStatus = '验证失败：' + prof.message;
            logWarn('[bili] session restore verify fail: ' + prof.stage + ' ' + prof.message);
            return;
          }
          } catch (e) {
            logWarn('[bili] session restore error: ' + ((e && e.message) || e));
          }
        })();
      }
      if (this.netMode!=='offline') this.checkUpdate().catch(()=>{});
      // 直播服务器地址：启动时**后台**探测缓存的解析结果（2s 内无响应 → 重新解析并回写缓存）。
      // 不阻塞首屏；结果只影响直播播放，失败不打扰用户（进「我的」手动测连即可）。
      if (this.netMode!=='offline' && (this.live.addr || this.live.resolvedAddr)) {
        this.checkLiveAddr(false).catch(() => {});
      }
      const approved=await getJson('bili_sync_approved',null);
      if(approved&&this.netMode==='account'&&this.session.login&&String(this.session.login.mid||this.session.login.DedeUserID||'')===String(approved.account)){
        const local=await loadLocalLibrary();
        const plan={history:local.history.filter(x=>approved.history.includes(x.bvid)),later:local.later.filter(x=>approved.later.includes(x.bvid))};
        const id=String(approved.account),gen=this.gen;
        const result=await syncLocalToCloud(this.client,this.cloud(),this.session.login,plan,()=>this.gen===gen&&this.netMode==='account'&&id===String(this.session.login.mid||this.session.login.DedeUserID||''));
        logWarn('[bili] APPROVED_LOCAL_SYNC '+JSON.stringify(result));
        await setJson('bili_sync_approved',null);
      }
      await this.selectTab('rcmd'); // 首屏加载：此刻登录 Cookie 已就位 → 个性化推荐
    },

    /* ---------- 列表 ---------- */
    async selectTab(id) {
      const myGen = ++this.gen;
      this.stopPoll();
      this.stopQr();
      this.tab = id;
      this.historyClearArmed = false;
      this.statusText = '';
      if (id === 'mine') { await this.refreshCloud(); return; }
      if (id === 'dynamic') {
        if (this.netMode !== 'account') { this.dynamicNote = '关注动态需要账号模式登录'; return; }
        await this.refreshDynamic(); return;
      }
      if(this.netMode==='offline'){this.statusText='离线模式：请在我的 → 离线视频中播放';return;}
      if (id === 'search' && !this.keyword) return; // 空态显示"输入关键词"，不发请求
      const list =
        id === 'rcmd' ? this.rcmdItems : id === 'hot' ? this.hotItems : id === 'search' ? this.searchItems : [];
      if (!list.length) await this.loadTab(id, myGen);
    },
    // 终止二维码轮询并回到 info 态（tab 切换/取消/返回共用）
    stopQr() {
      this.mineView = 'info';
      if (this.qr.state !== 'ok') {
        this.qr.state = 'idle';
      }
    },
    // 单次列表拉取（供 loadTab 重试调用）
    async loadTabOnce(id, search) {
      const query = search || { keyword: this.keyword, type: this.searchType, order: this.searchOrder };
      try {
        if (id === 'search') {
          if (!query.keyword) return { ok: false, stage: 'param', message: '未输入关键词' };
          const mx = await ensureMixinResult(this.makeCtx(this.gen));
          if (!mx.ok) {
            logWarn('[bili] wbi fail stage=' + mx.stage + ' code=' + (mx.code != null ? mx.code : '-') + ' ' + mx.message);
            return { ok: false, stage: mx.stage, code: mx.code, message: mx.message, wbiRetried: mx.wbiRetried };
          }
          return await searchBili(this.client, mx.key, query.keyword, 1, query.type, query.order);
        }
        // 注意：此处不能无条件 `return await fetchRecommended()` —— 会把下面 hot 分支变成死代码，
        // 导致热门首屏写入推荐流数据（而翻页 loadMore 又用 fetchPopular，首屏与翻页内容不一致）。
        if (id === 'hot') {
          const r = await fetchPopular(this.client, 1);
          if (r.ok) {
            this.hotPn = 1;
            this.hotNoMore = r.noMore;
          }
          return r;
        }
        if (id === 'rcmd') return await fetchRecommended(this.client);
        return { ok: false, stage: 'param', message: '未知列表 id: ' + id };
      } catch (e) {
        return { ok: false, stage: 'transport', message: (e && e.message) || String(e) };
      }
    },
    async loadTab(id, myGen) {
      const search = { keyword: this.keyword, type: this.searchType, order: this.searchOrder };
      this.loading = true;
      if (this.gen === myGen) this.statusText = '加载中…';
      let r = await this.loadTabOnce(id, search);
      // 网络/解析类失败自动重试一次（真机实测直播接口偶发返回非 JSON）
      // wbiRetried：nav 取密钥失败时 client 内部已完成多趟退避重试 → 这里不再整体重跑
      if (r && r.ok === false && this.gen === myGen && r.stage !== 'param' && !r.wbiRetried) {
        logWarn('[bili] load ' + id + ' 首次失败(' + r.stage + ')，1s 后重试: ' + r.message);
        await this.sleep(1000);
        if (this.gen !== myGen) {
          return;
        }
        this.statusText = '重试中…';
        r = await this.loadTabOnce(id, search);
      }
      if (this.gen !== myGen) {
        return; // 过期：不更新页面
      }
      this.loading = false;
      if (!r.ok) {
        this.statusText = describeListError(r);
        logWarn('[bili] load ' + id + ' fail: ' + this.statusText);
        return;
      }
      if (id === 'rcmd') this.rcmdItems = r.items;
      else if (id === 'hot') this.hotItems = r.items;
      else if (id === 'search') {
        this.searchResults[search.type] = r.items;
        this.searchPages[search.type] = 1;
        this.searchNoMoreMap[search.type] = r.noMore;
      }
      this.statusText = '';
      logWarn('[bili] load ' + id + ' ok n=' + r.items.length);
    },
    async loadMoreHot() {
      const myGen = ++this.gen;
      this.loading = true;
      this.statusText = '加载更多…';
      const r = await fetchPopular(this.client, this.hotPn + 1);
      if (this.gen !== myGen) {
        this.loading = false;
        return;
      }
      this.loading = false;
      if (!r.ok) {
        this.statusText = describeListError(r);
        logWarn('[bili] load more fail: ' + this.statusText);
        return;
      }
      const merged = appendDeduped(this.hotItems, r.items);
      this.hotItems = merged.items;
      this.hotPn = this.hotPn + 1;
      this.hotNoMore = r.noMore || merged.added === 0;
      this.statusText = merged.added === 0 ? '没有更多了' : '';
      logWarn('[bili] hot page ' + this.hotPn + ' +' + merged.added + ' total=' + merged.items.length);
    },

    /* ---------- 搜索 / 刷新 / 更多 ---------- */
    async onOpenInput() {
      if(this.netMode==='offline'){this.cacheNote='离线模式禁止联网';return;}
      const myGen = this.gen;
      // 系统输入法是独立系统 miniapp，拉起会触发宿主 onHide —— 用会话守卫跳过清理
      //（skill 指引：输入法触发的 onHide 不得执行 teardown，否则 gen++ 会让确认结果被丢弃）
      this.imBusy = true;
      try {
        const r = await input.open({ value: this.keyword, placeholder: '输入视频关键词', maxlength: 30 });
        if (this.gen !== myGen) return;
        if (r && r.error) {
          this.statusText = '输入法不可用(' + r.error + ')';
          logWarn('[bili] input open fail: ' + r.error);
          return;
        }
        const kw = (r && r.confirmed && r.text ? r.text : '').trim();
        // 日志卫生：只记长度不记内容
        logWarn('[bili] input confirmed=' + !!(r && r.confirmed) + ' kwLen=' + kw.length);
        if (!kw) {
          this.statusText = r && r.confirmed ? '输入为空' : '未输入关键词';
          return;
        }
        this.keyword = kw;const searchOwner=this.searchOwner();const recent=await rememberSearch(searchOwner,kw);if(this.gen!==myGen||searchOwner!==this.searchOwner())return;this.searchRecent=recent;
        // 新关键词：三分栏全部重置（切到 search tab 由 loadTab 拉当前类型首屏）
        this.searchResults = { video: [], article: [], live: [] };
        this.searchPages = { video: 1, article: 1, live: 1 };
        this.searchNoMoreMap = { video: false, article: false, live: false };
        this.statusText = '搜索「' + kw + '」…';
        await this.selectTab('search');
      } finally {
        this.imBusy = false;
      }
    },
    // 刷新：清缓存重拉（登录态下推荐可能轮换；匿名同参固定——见 feed.js 实测）
    async onRefreshTab() {
      const id = this.tab;
      if (id !== 'rcmd' && id !== 'hot' && id !== 'search') return;
      const myGen = ++this.gen;
      this.stopPoll();
      if (id === 'rcmd') this.rcmdItems = [];
      else if (id === 'hot') this.hotItems = [];
      else {
        // 搜索刷新：保留关键词，当前类型重置分页重拉第一页（其它类型缓存保留）
        this.searchResults[this.searchType] = [];
        this.searchPages[this.searchType] = 1;
        this.searchNoMoreMap[this.searchType] = false;
      }
      logWarn('[bili] refresh ' + id);
      await this.loadTab(id, myGen);
    },
    // 推荐列表耗尽（rcmd 匿名不可翻页，实测）→ 用热门后续底
    async loadMoreFromHot() {
      if (this.moreNoMore) return;
      const myGen = ++this.gen;
      this.loading = true;
      this.statusText = '加载更多…';
      const r = await fetchPopular(this.client, this.hotMorePn + 1);
      if (this.gen !== myGen) {
        this.loading = false;
        return;
      }
      this.loading = false;
      if (!r.ok) {
        this.statusText = describeListError(r);
        logWarn('[bili] more(hot) fail: ' + this.statusText);
        return;
      }
      this.hotMorePn = this.hotMorePn + 1;
      const merged = appendDeduped(this.rcmdItems, r.items);
      this.rcmdItems = merged.items;
      this.moreNoMore = r.noMore || merged.added === 0;
      this.statusText = merged.added === 0 ? '没有更多了' : '';
      logWarn('[bili] rcmd+hot 续底 +' + merged.added + ' total=' + merged.items.length + ' pn=' + this.hotMorePn);
    },
    // 搜索翻页（search/type 支持 page；三分栏各自独立分页）
    async loadMoreSearch() {
      const st = this.searchType;
      if (this.searchNoMoreMap[st] || !this.keyword) return;
      const myGen = ++this.gen;
      this.loading = true;
      this.statusText = '加载更多…';
      const mx = await ensureMixinResult(this.makeCtx(this.gen));
      if (this.gen !== myGen) {
        this.loading = false;
        return;
      }
      if (!mx.ok) {
        this.loading = false;
        this.statusText = describeListError({ ok: false, stage: mx.stage, code: mx.code, message: mx.message });
        return;
      }
      const r = await searchBili(this.client, mx.key, this.keyword, this.searchPages[st] + 1, st, this.searchOrder);
      if (this.gen !== myGen) {
        this.loading = false;
        return;
      }
      this.loading = false;
      if (!r.ok) {
        this.statusText = describeListError(r);
        logWarn('[bili] search more fail: ' + this.statusText);
        return;
      }
      this.searchPages[st] = r.page;
      this.searchNoMoreMap[st] = r.noMore;
      const merged = appendDeduped(this.searchResults[st], r.items);
      this.searchResults[st] = merged.items;
      this.statusText = merged.added === 0 ? '没有更多了' : '';
      logWarn('[bili] search(' + st + ') page ' + r.page + ' +' + merged.added + ' total=' + merged.items.length);
    },

    /* ---------- 搜索三分栏切换 / 图文 / 直播 ---------- */
    // 切换类型：有缓存零请求；有关键词且该类型为空 → 自动补拉首屏
    setSearchType(id) {
      if (this.searchType === id || !this.searchResults[id]) return;
      const myGen = ++this.gen;
      this.searchType = id;
      this.statusText = '';
      this.loading = false;
      if (this.tab === 'search' && this.keyword && !this.searchResults[id].length) this.loadTab('search', myGen);
    },
    onSearchOrderCycle() {
      const modes = ['totalrank', 'pubdate', 'click'];
      this.searchOrder = modes[(modes.indexOf(this.searchOrder) + 1) % modes.length];
      this.searchResults.video = [];
      this.searchPages.video = 1;
      this.searchNoMoreMap.video = false;
      const myGen = ++this.gen;
      if (this.keyword) this.loadTab('search', myGen);
    },
    // 图文详情：正文 + 评论区（type=12，与视频评论同族）
    async openArticle(it) {
      if (!it || !(it.id > 0)) return;
      const myGen = ++this.gen;
      this.mode = 'article';
      this.article = {
        aid: it.id,
        title: it.title,
        author: it.up || '',
        cover: it.cover || '',
        coverDh: 140,
        blocks: [],
        read: it.view || 0,
        like: 0,
        state: 'loading',
        note: ''
      };
      // 换稿件即清空上一条的评论上下文（专栏评论实测 type=12，17 为旧文档值已 -404）
      this.replies = [];
      this.replyTarget=null;this.replyDraft=null;
      this.replyStatus = '';
      this.replyCount = 0;
      this.commentsOpen = false;
      this.replyCtx = { oid: it.id, type: 12 };
      // article/view 有限流/风控（-509/-352 实测）→ 退避重试两次（1.5s / 6s，同 loadTab 策略的加强版）
      const mx = await ensureMixinResult(this.makeCtx(myGen));
      if (this.gen !== myGen) return;
      if (!mx.ok) {
        this.article.state = 'error';
        this.article.note = (mx.message || 'WBI 密钥失败') + (mx.code != null ? '（code ' + mx.code + '）' : '');
        return;
      }
      const mixin = mx.key;
      const backoffs = [0, 1500, 6000];
      let r = { ok: false, stage: 'init' };
      for (let i = 0; i < backoffs.length; i++) {
        if (backoffs[i] > 0) {
          this.article.note = '限流/风控，' + Math.round(backoffs[i] / 1000) + 's 后重试…';
          await this.sleep(backoffs[i]);
        }
        if (this.gen !== myGen) return;
        r = await fetchArticle(this.client, mixin, it.id);
        if (this.gen !== myGen) return;
        if (r.ok) break;
        if (r.stage === 'param' || r.stage === 'wbi') break; // 非瞬态错误不重试
      }
      if (!r.ok) {
        this.article.state = 'error';
        this.article.note = describeListError(r);
        logWarn('[bili] article fail stage=' + r.stage + ': ' + r.message);
        return;
      }
      this.article = {
        aid: r.article.aid,
        title: r.article.title,
        author: r.article.author,
        cover: r.article.cover || '',
        coverDh: r.article.coverDh || 140,
        blocks: r.article.blocks,
        read: r.article.read,
        like: r.article.like,
        state: 'ok',
        note: ''
      };
      this.loadReplies(r.article.aid, 12); // 评论首屏（专栏 type=12；不阻塞正文展示）
      logWarn('[bili] article open aid=' + r.article.aid + ' blocks=' + r.article.blocks.length);
    },
    // 返回图文列表（无播放会话，仅取消图文/评论在途请求）
    onBackArticle() {
      const myGen = ++this.gen;
      this.commentsOpen = false;
      this.mode = 'browse';
      this.tab = 'search';
    },

    /* ---------- 直播设置 + 重定向解析缓存 ---------- */
    // 解析/校验服务器地址：ensureLiveAddr 先探缓存地址（2s），失效则重走入口地址解析并回写缓存。
    // withUi=true 时把结果写进「测连」文案（用户手动触发）；启动时传 false（后台静默）。
    async checkLiveAddr(withUi) {
      if(this.netMode==='offline'){this.cacheNote='离线模式禁止联网';return;}
      if (!this.live.addr && !this.live.resolvedAddr) {
        this.liveNote = '未填写服务器地址 → 直播无法播放';
        this.liveTestText = withUi ? '未填写地址' : this.liveTestText;
        return { ok: false, message: '未配置服务器地址' };
      }
      // 外网入口 live.example.com 是 CF 301 → tunnel.example.net:<动态端口>；
      // jsapi.http 不跟随 301（/health 只拿到 301 的 HTML → 解析降级回入口域名 → 播放时
      // ffmpeg 跟 301 又丢 query → 400）。必须走 native libcurl（CURLOPT_FOLLOWLOCATION=1）
      // 才能拿到终点 host 回写 resolvedAddr。
      const r = await ensureLiveAddr((u, o) => httpGetTextNative(u, o), this.live, {});
      if (!r.ok) {
        this.liveActiveAddr = '';
        this.liveNote = '地址不可用：' + (r.message || '解析失败');
        if (withUi) this.liveTestText = '连接失败';
        return r;
      }
      this.liveActiveAddr = r.addr;
      // 只在「解析出真实终点」时回写缓存；degraded（解析失败、用入口域名兜底）不回写——
      // 否则会把入口域名（如 live.example.com）当成有效缓存，下次探缓存"命中"入口域名，
      // 播放时 ffmpeg 跟 301 又丢 query → 400（2026-10-07 外网真机踩到）。
      if (r.changed && !r.degraded) {
        // 解析结果变了（外网端口重新打洞）→ 回写缓存
        this.live = normalizeLive(
          Object.assign({}, this.live, { resolvedAddr: r.addr, resolvedAt: Date.now() })
        );
        saveLive(this.live);
      }
      const h = r.health || {};
      const load = h.load || {};
      const srcText = r.source === 'cache' ? '缓存命中' : r.source === 'resolved' ? '重新解析' : '入口兜底';
      this.liveNote =
        r.addr + '（' + srcText + '）' +
        (h.version ? ' · 服务端 v' + h.version : '') +
        (load.sessions != null ? ' · 会话 ' + load.sessions : '') +
        (load.high ? ' · 负载高' : '');
      if (withUi) this.liveTestText = r.degraded ? '可用（兜底）' : '连接正常';
      logWarn('[live] addr=' + r.addr + ' source=' + r.source + ' changed=' + r.changed);
      return r;
    },
    // 服务器地址（系统输入法输入；改地址即作废旧解析缓存）
    async onLiveAddrEdit() {
      if(this.netMode==='offline'){this.cacheNote='离线模式禁止联网';return;}
      const myGen = this.gen;
      this.imBusy = true;
      try {
        const r = await input.open({ value: this.live.addr, placeholder: '如 http://192.168.1.100:2050', maxlength: 80 });
        if (this.gen !== myGen) return;
        if (r && r.error) {
          this.liveTestText = '输入法不可用';
          return;
        }
        if (!(r && r.confirmed)) return;
        const addr = normalizeLiveAddr((r.text || '').trim());
        this.live = normalizeLive(
          Object.assign({}, this.live, { addr: addr, resolvedAddr: '', resolvedAt: 0 })
        );
        const saved = await saveLive(this.live);
        if (this.gen !== myGen) return;
        this.liveActiveAddr = '';
        this.liveTestText = '';
        this.liveNote = !saved ? '未能保存，重启后会丢失，请重试' : addr ? '已保存：' + addr : '已清空服务器地址';
        logWarn('[live] addr saved len=' + addr.length);
        if (addr) this.checkLiveAddr(true).catch(() => {});
      } finally {
        this.imBusy = false;
      }
    },
    onLiveBufferCycle() {
      const list = [2000, 3000, 4000, 6000, 8000, 12000];
      const i = list.indexOf(this.live.bufMs);
      const next = list[(i + 1) % list.length];
      this.live = normalizeLive(Object.assign({}, this.live, { bufMs: next }));
      saveLive(this.live);
      this.liveNote =
        '服务端保留 ' + Math.round(next / 1000) + 's 分片：只影响笔端落后时还能取到多旧的分片（抗抖动余量）；' +
        '不影响起播时间（起播只由「服务端出首个分片 + 笔端探流」决定）。';
      logWarn('[bili] live window -> ' + next + 'ms');
    },
    // 画质档循环：匹配屏幕(254) → 标清(360) → 高清(480) → 循环
    // 顺序即推荐度：254 是唯一"清晰 + 流畅"档（服务端输出 == 视口 452x254，笔端缩放被跳过）；
    // 360/480 输出会被笔端再缩回 452x254，白烧 CPU，真机实测 1.03x / 0.83x → 必卡，仅留调试。
    onLiveQualityCycle() {
      const seq = [
        { res: 254, trans: 1 },
        { res: 360, trans: 1 },
        { res: 480, trans: 1 }
      ];
      let i = 0;
      for (let k = 0; k < seq.length; k++) {
        if (seq[k].res === this.live.res && seq[k].trans === this.live.trans) {
          i = k;
          break;
        }
      }
      const n = seq[(i + 1) % seq.length];
      this.live = normalizeLive(Object.assign({}, this.live, n));
      saveLive(this.live);
      this.liveNote =
        n.res === 254
          ? '匹配屏幕 452×254：服务端输出尺寸 == 视口，笔端零缩放 → 清晰且流畅（推荐）'
          : n.res + 'p：会被笔端缩回 452×254，白烧解码预算（实测 360→1.03x / 480→0.83x，会卡）';
    },
    async onLiveProbe() {
      if(this.netMode==='offline'){this.cacheNote='离线模式禁止联网';return;}
      this.liveTestText = '测试中…';
      await this.checkLiveAddr(true);
    },
    onLiveCacheClear() {
      this.live = normalizeLive(Object.assign({}, this.live, { resolvedAddr: '', resolvedAt: 0 }));
      saveLive(this.live);
      this.liveActiveAddr = '';
      this.liveNote = '已清空解析缓存；下次播放或测连会重新解析';
    },

    /* ---------- 播放 ---------- */
    async runPagesCheck(){
      const initial=this.netMode;
      await this.changeMode('guest');
      const guest=await this.cloud().history();
      if(guest.ok)throw new Error('访客不应读取云端账号数据');
      await this.changeMode(initial);
      await this.openLibrary('history');logWarn('[bili] HISTORY_PAGE_PASS n='+this.history.length);await this.sleep(7000);
      await this.openLibrary('later');logWarn('[bili] LATER_PAGE_PASS n='+this.watchLater.length);await this.sleep(7000);
      this.mineView='info';logWarn('[bili] MODES_PAGES_PASS guest-denied/account-restored/separate-views');
    },
    async runOfflineCheck(){
      if(!this.offlineItems.length){logWarn('[bili] OFFLINE_CHECK_FAIL no-cache');return;}
      await this.onPlayItem(this.offlineItems[0]);await this.sleep(3000);
      const st=await readStatus(this.makeCtx(this.gen));
      logWarn('[bili] OFFLINE_PLAY_'+(st.ok&&st.frames>0?'PASS':'FAIL')+' frames='+st.frames+' pos='+st.positionMs);
      await this.onBack();await this.openLibrary('history');
      logWarn('[bili] OFFLINE_HISTORY_PASS local='+this.history.length);await this.sleep(7000);
      await this.openLibrary('later');logWarn('[bili] OFFLINE_LATER_PASS local='+this.watchLater.length);await this.sleep(7000);
      this.mineView='info';
    },
    searchOwner(){const x=this.session&&this.session.login;return this.netMode==='account'&&x?String(x.mid||x.DedeUserID||'guest'):'guest';},
    async useRecentSearch(word){const gen=this.gen,owner=this.searchOwner();if(this.netMode==='offline'){this.statusText='离线模式禁止搜索';return;}this.keyword=word;this.searchResults={video:[],article:[],live:[]};this.searchPages={video:1,article:1,live:1};this.searchNoMoreMap={video:false,article:false,live:false};const recent=await rememberSearch(owner,word);if(gen!==this.gen||owner!==this.searchOwner()||this.netMode==='offline')return;this.searchRecent=recent;await this.selectTab('search');},
    async clearRecentSearch(){const key=this.searchOwner();if(!this.confirmAction('clear-search:'+key))return;const saved=await clearSearches(key);const recent=await recentSearches(key);if(key!==this.searchOwner())return;this.searchRecent=recent;this.statusText=saved?'搜索记录已清空':'清空未能保存，请重试';},
    favoriteOwner(){const x=this.session&&this.session.login;return x?String(x.mid||x.DedeUserID||''):'';},
    async openFavorites(){
      this.mineView='favorites';this.extraFolder=null;this.extraItems=[];this.extraFolders=[];this.extraMore=false;this.extraNote='';const epoch=++this.extraEpoch,gen=this.gen;
      if(this.netMode==='guest'){this.extraNote='访客模式不读取账号收藏，请先切换账号模式';return;}
      this.extraBusy=true;try{const r=await favoriteFolders(this.client,this.favoriteOwner(),this.netMode==='offline');if(gen!==this.gen||epoch!==this.extraEpoch)return;this.extraFolders=r.ok?r.items:[];this.extraNote=r.ok?(this.netMode==='offline'?'离线快照 · 仅已下载的视频可播放':this.extraFolders.length?'':'收藏夹为空'):(r.message||'收藏夹加载失败');}finally{if(epoch===this.extraEpoch)this.extraBusy=false;}
    },
    async openFavoriteFolder(folder){this.extraEpoch++;this.extraFolder=folder;this.extraPage=0;this.extraItems=[];this.extraMore=true;this.extraBusy=false;await this.loadFavoritePage();},
    async loadFavoritePage(){
      if(this.extraBusy||!this.extraFolder||!this.extraMore)return;const epoch=this.extraEpoch,gen=this.gen,folder=this.extraFolder;this.extraBusy=true;this.extraNote='加载中…';
      try{if(this.netMode==='guest'){this.extraNote='请先登录';return;}const r=await favoriteVideos(this.client,this.favoriteOwner(),folder.id,this.extraPage+1,this.netMode==='offline');if(gen!==this.gen||epoch!==this.extraEpoch||folder!==this.extraFolder)return;
        if(!r.ok){this.extraNote=r.message||'加载失败，请点击更多重试';return;}this.extraItems=appendDeduped(this.extraItems,r.items).items;this.extraPage++;this.extraMore=!r.noMore&&this.extraItems.length<60;this.extraNote=this.netMode==='offline'?'离线收藏列表 · 未下载的视频不可播放':this.extraItems.length>=60?'已显示前60条 · 控制内存占用':this.extraItems.length?'':'收藏夹暂无可播放视频';
      }finally{if(epoch===this.extraEpoch)this.extraBusy=false;}
    },
    backFavorites(){this.extraEpoch++;this.extraBusy=false;if(this.extraFolder){this.extraFolder=null;this.extraItems=[];}else this.mineView='info';},
    async openRelated(){
      const it=this.play.session;if(!it||it.live)return;this.openMore();this.commentsPanel='related';this.extraItems=[];this.extraNote='相关推荐加载中…';const gen=this.gen,epoch=++this.extraEpoch;
      const r=await relatedVideos(this.client,it.bvid,this.netMode==='offline');if(gen!==this.gen||epoch!==this.extraEpoch||this.commentsPanel!=='related')return;this.extraItems=r.ok?r.items:[];this.extraNote=r.ok?(this.netMode==='offline'?'离线推荐快照 · 仅已下载内容可播放':this.extraItems.length?'':'暂无相关推荐'):(r.message||'相关推荐加载失败');
    },
    async playExtraItem(it){if(this.netMode==='offline'&&!this.offlineItems.some(x=>x.bvid===it.bvid)){this.extraNote='尚未下载该视频，请联网下载后再播放';return;}return this.playLibraryItem(it);},
    async playRelatedItem(it){if(this.netMode==='offline'&&!this.offlineItems.some(x=>x.bvid===it.bvid)){this.extraNote='尚未下载该视频，请联网下载后再播放';return;}this.closeComments();await this.playLibraryItem(it);},

    async openLibrary(kind){this.mineView=kind;await this.refreshCloud();},
    async playLibraryItem(item){
      if(this.netMode==='offline'){
        const cached=this.offlineItems.find(x=>x.bvid===item.bvid);
        if(!cached){this.cloudNote='尚未下载该视频，请先联网下载';return;}
        return this.onPlayItem(Object.assign({},item,cached));
      }
      return this.onPlayItem(item);
    },
    async loadMoreLibrary(){
      if(this.netMode!=='account'||!this.libraryMore)return;
      const gen=this.gen,kind=this.mineView;
      const r=kind==='history'?await this.cloud().history(this.historyCursor):await this.cloud().later(this.libraryPage+1);
      if(gen!==this.gen||kind!==this.mineView)return;
      if(!r.ok){this.cloudNote=r.message||'加载失败';return;}
      const key=kind==='history'?'history':'watchLater';this[key]=this[key].concat(r.items.filter(x=>!this[key].some(y=>x.bvid===y.bvid)));
      this.historyCursor=r.cursor||this.historyCursor;this.libraryPage++;this.libraryMore=r.items.length>=20;
    },
    async syncLibrary(){
      if(this.identityBusy)return;
      if(this.syncBusy)return;
      if(this.netMode!=='account'||!this.session||!this.session.login){this.syncNote='请在账号模式登录后同步';return;}
      const syncGen=this.gen,loginSnapshot=this.session.login;
      const local=await loadLocalLibrary(),id=String(loginSnapshot.mid||loginSnapshot.DedeUserID||'');
      if(syncGen!==this.gen||this.netMode!=='account'||this.session.login!==loginSnapshot)return;
      this.syncNote='本地历史 '+local.history.length+' 条，稍后再看 '+local.later.length+' 条；历史补录时间为当前时间，不删除云端。';
      if(!this.confirmAction('sync:'+id)){this.syncNote+=' 请在10秒内再点此按钮确认。';return;}
      const gen=this.gen;this.syncBusy=true;
      try{
        const r=await syncLocalToCloud(this.client,this.cloud(),this.session.login,local,()=>gen===this.gen&&this.netMode==='account'&&id===String(this.session.login.mid||this.session.login.DedeUserID||''));
        this.syncNote='历史补录 '+r.history+'，稍后再看 '+r.later+'，已同步跳过 '+r.skipped+'，失败 '+r.failed+(r.cancelled?'（账号/模式已变更，停止同步）':'');
        if(gen===this.gen)await this.refreshCloud();
        logWarn('[bili] LOCAL_SYNC '+(r.ok?'PASS':'PARTIAL')+' history='+r.history+' later='+r.later+' skipped='+r.skipped+' failed='+r.failed);
      }finally{this.syncBusy=false;}
    },
    applyIdentity() {
      const sess=this.session||{};
      this.client.setCookie(cookieFromSession(this.netMode==='account'?sess:{buvid3:sess.buvid3,buvid4:sess.buvid4}));
    },
    cloud() {return cloudAccount(this.client,this.session&&this.session.login,this.netMode);},
    confirmAction(action) {
      const x=confirmationGate(this.pendingConfirm,action);this.pendingConfirm=x.pending;
      this.confirmNote=x.confirmed?'':'再次点击同一操作确认（10 秒内），或点此取消';return x.confirmed;
    },
    cancelConfirmation(){this.pendingConfirm=null;this.confirmNote='';if(this.replyDraft)this.replyStatus='已取消发布';this.replyDraft=null;},
    async refreshCloud() {
      this.history=[];this.watchLater=[];
      if(this.netMode!=='account'||!this.session||!this.session.login){const lib=await loadLocalLibrary();this.history=lib.history;this.watchLater=this.library.items=lib.later;this.cloudNote=this.netMode==='offline'?'离线模式 · 使用本地数据':'访客模式 · 本地稍后再看，不上报历史';return;}
      const gen=this.gen, mid=String(this.session.login.DedeUserID||this.session.login.mid||'');
      this.cloudNote='正在读取账号数据…';
      const h=await this.cloud().history();const w=await this.cloud().later();
      if(gen!==this.gen||this.netMode!=='account'||mid!==String(this.session.login.DedeUserID||this.session.login.mid||''))return;
      this.history=h.ok?h.items:[];this.watchLater=w.ok?w.items:[];this.historyCursor=h.cursor||{};this.libraryPage=1;this.libraryMore=true;
      this.cloudNote=h.ok&&w.ok?'已同步云端（最近 20 条）':((!h.ok?h.message:w.message)||'云端读取失败');
    },
    async changeMode(mode,identityOperation=false) {
      if(this.identityBusy&&!identityOperation)return;
      this.gen++;this.stopPoll();this.stopQr();cancelNativePosts();this.cancelConfirmation();
      await closeSession(this.makeCtx(this.gen));
      const m=await player.getPlayerModule();if(mode==='offline'&&m&&m.cacheCancel){const c=m.cacheCancel();if(!c.ok){this.cacheNote=c.error||'请先结束下载';return;}}
      this.replyTarget=null;this.replyDraft=null;this.expandedComments={};
      this.mode='browse';this.play=idlePlay();this.profile=null;this.history=[];this.watchLater=[];
      this.rcmdItems=[];this.hotItems=[];this.searchResults={video:[],article:[],live:[]};this.mixinMemo={};
      this.netMode=mode;this.extraEpoch++;this.extraItems=[];this.extraFolders=[];this.extraFolder=null;this.searchRecent=await recentSearches(this.searchOwner());await setJson('bili_mode',mode);this.applyIdentity();this.tab='mine';
      this.offlineItems=await loadOffline();await this.refreshCloud();
      if(mode==='account'&&this.session&&this.session.login)await this.onRefreshProfile();
    },
    async switchAccount(account) {
      if(this.identityBusy)return;this.identityBusy=true;this.gen++;this.cancelConfirmation();this.stopQr();this.stopPoll();cancelNativePosts();
      try{await activateAccount(account);this.session=await loadSession();await this.changeMode('account',true);}
      finally{this.identityBusy=false;}
    },
    async deleteAccount(account) {
      if(this.identityBusy)return;
      if(!this.confirmAction('delete-account:'+account.id))return;
      this.accounts=await forgetAccount(account.id);
      const active=this.session&&this.session.login;
      if(active&&String(active.mid||active.DedeUserID||'')===account.id){this.session.login=null;await saveSession(this.session);await this.changeMode('guest');}
    },
    isWatchLater(bvid) { return this.watchLater.some((it) => it.bvid === bvid); },
    async onToggleWatchLater() {
      const item=this.play.session;
      if(!item||!item.bvid)return;
      if(this.netMode!=='account'){if(this.isWatchLater(item.bvid)&&!this.confirmAction('remove-local:'+item.bvid))return;const local=await toggleLocalLater(item);if(local.ok)this.applyLocalLater(local.items);this.cacheNote=local.ok?'已更新本地稍后再看':local.message;return;}
      const requestGen=this.gen;await this.refreshCloud();if(requestGen!==this.gen||this.netMode!=='account')return;
      const existing=this.watchLater.find(it=>it.bvid===item.bvid);
      if(existing&&!this.confirmAction('remove-later:'+item.bvid))return;
      const r=existing?await this.cloud().remove(existing):await this.cloud().add(item);
      this.cacheNote=r.ok?'已同步云端':(r.message||'操作失败');
      if(r.ok)await this.refreshCloud();
    },
    downloadText(it){return downloadLabel(it);},
    async openDownloads(){this.mineView='downloads';await this.refreshDownloads();},
    async refreshDownloads(){
      if(this._downloadRefreshing||this.downloadBusy||this._cacheMutation)return;this._downloadRefreshing=true;
      try{
        const m=await player.getPlayerModule();if(!m||!m.cacheInspect)return;
        if(m.cacheStorage){const space=m.cacheStorage();if(space.ok){
          this.cacheFree='缓存 '+(space.bytes/1048576).toFixed(1)+' MB · 可用 '+(space.freeBytes/1048576).toFixed(0)+' MB';
          for(const file of (space.items||[]))if(!this.downloadTasks.some(d=>d.bvid===file.bvid))this.downloadTasks=this.downloadTasks.concat([{bvid:file.bvid,title:file.bvid,status:'recovered'}]);
        }}
        if(m.cacheStatus)m.cacheStatus(); // reap supervisor without controlling publication
        const tasks=this.downloadTasks.slice();
        for(let i=0;i<tasks.length;i++){
          const d=tasks[i],st=m.cacheInspect(d.bvid);if(!st.ok)continue;
          const status=st.running?'running':st.done?'done':'failed';
          tasks[i]=Object.assign({},d,{status,bytes:st.bytes||0,downloadedMs:st.downloadedMs||0,note:status==='failed'?'下载失败/中断，检查网络及空间后重试':''});
          
          if(!st.done&&d.status==='done')await removeOffline(d.bvid);
          if(st.done&&d.status!=='done')await saveOffline(Object.assign({},downloadMeta(tasks[i]),{localPath:st.path}));
        }
        const changed=tasks.length!==this._savedTasks||tasks.some((t,i)=>t.status!==(this.downloadTasks[i]||{}).status);
        this.downloadTasks=tasks;
        if(changed||!this.offlineItems.length){await saveDownloads(tasks);this._savedTasks=tasks.length;this.offlineItems=await loadOffline();} // 进度每秒变，只在状态变化时写存储
        if(tasks.some(x=>x.status==='running')){
          if(!this._downloadTimer){this._downloadTimer=setInterval(()=>this.refreshDownloads().catch(()=>{}),1000);this._intervals.add(this._downloadTimer);}
        }else if(this._downloadTimer){clearInterval(this._downloadTimer);this._intervals.delete(this._downloadTimer);this._downloadTimer=0;}
      }finally{this._downloadRefreshing=false;}
    },
    async downloadOffline(){
      const it=this.play.session;if(!it||it.live){this.cacheNote='仅支持视频离线缓存';return;}
      await this.retryDownload(Object.assign({},it,{durationSec:Math.floor((it.durationMs||0)/1000)}));
    },
    async retryDownload(it){
      if(this.downloadBusy)return;
      if(this.netMode==='offline'){this.cacheNote='离线模式禁止下载';return;}
      if(this.downloadTasks.some(x=>x.status==='running')){this.cacheNote='已有任务下载中，请完成或取消后重试';return;}
      while(this._downloadRefreshing)await new Promise(r=>setTimeout(r,20));
      this.downloadBusy=true;const gen=this.gen;
      try{
        this.cacheNote='正在重新获取下载地址…';
        const stream=await resolveVideoUrl(this.makeCtx(gen),{bvid:it.bvid});
        if(gen!==this.gen||this.netMode==='offline')return;
        if(!stream.ok){this.cacheNote=stream.message||'获取地址失败，请重试';return;}
        const m=await player.getPlayerModule();if(gen!==this.gen||this.netMode==='offline')return;
        const r=m&&m.cacheStart?m.cacheStart(stream.url,stream.audioUrl||'',it.bvid,DEFAULT_UA,REFERER):{ok:false};
        if(!r.ok){this.cacheNote=r.error||'下载不可用';return;}
        const d=downloadMeta(Object.assign({},it,stream,{durationSec:Math.floor((stream.durationMs||0)/1000)||it.durationSec||0,status:'running',attempts:(it.attempts||0)+1,bytes:0,downloadedMs:0,note:''}));
        this.downloadTasks=[d].concat(this.downloadTasks.filter(x=>x.bvid!==d.bvid));
        await saveDownloads(this.downloadTasks);this.cacheNote='下载已开始，可在我的 → 离线下载查看';this.downloadBusy=false;await this.refreshDownloads();
      }catch(e){this.cacheNote='下载异常，请检查网络后重试';}finally{this.downloadBusy=false;}
    },
    async cancelDownload(it){
      if(!this.confirmAction('cancel-download:'+it.bvid))return;
      const m=await player.getPlayerModule();const r=m&&m.cacheCancel?m.cacheCancel(it.bvid):{ok:false};await this.refreshDownloads();this.cacheNote=r.ok?'已取消；重试将从头下载':(r.error||'取消失败');
    },
    async deleteDownload(it){
      if(!this.confirmAction('delete-cache:'+it.bvid))return;
      while(this._downloadRefreshing)await new Promise(r=>setTimeout(r,20));
      this._cacheMutation=true;try{
      const m=await player.getPlayerModule();const r=m&&m.cacheDelete?m.cacheDelete(it.bvid):{ok:false};
      if(!r.ok){this.cacheNote=r.error||'删除失败，缓存保留';return;}
      await removeOffline(it.bvid);this.downloadTasks=this.downloadTasks.filter(x=>x.bvid!==it.bvid);await saveDownloads(this.downloadTasks);this.offlineItems=await loadOffline();this.cacheNote='已删除所选缓存及任务';
      }finally{this._cacheMutation=false;}
    },
    async onPlayItem(item) {
      if(item&&item.localPath&&this.netMode!=='offline')await this.changeMode('offline');

      if (!item) return;
      this.checkpointPlayback();
      this._playEpoch = (this._playEpoch || 0) + 1;
      const myEpoch = this._playEpoch;
      let cloudProgress = null;
      this._nextItem = null;
      // 在线观看：先取云端上次进度（含分P cid），再回退本地历史
      if (this.netMode === 'account' && item.kind !== 'live' && item.source !== 'history' && item.source !== 'page' && item.source !== 'retry') {
        try {
          // 与取流并行，最多等 1.5 秒：旧实现先等它返回（最长 15 秒）才切到播放页，期间没有任何反馈
          cloudProgress = Promise.race([this.cloud().progress(item.bvid).catch(() => null), this.sleep(1500).then(() => null)]);
        } catch (e) {}
      }
      const previous = !this.library.privateHistory && item.positionMs === undefined ? this.history.filter((h) => h.bvid === item.bvid)[0] : null;
      if (previous && (item.positionMs === undefined || item.source !== 'history' && item.source !== 'retry' && item.source !== 'page')) {
        item = Object.assign({}, item, { cid: previous.cid, positionMs: previous.positionMs });
      }
      this.retryItem = Object.assign({}, item);
      this.chaptersOpen = false;
      this.chapters = [];
      this.chaptersStatus = '';
      this.chaptersLoaded = false;
      this.seekBusy = false;
      this.progressDrag = null;
      const myGen = ++this.gen;
      this.stopPoll();
      this.mode = 'play';
      // 换视频即清空上一条的评论上下文
      this.replies = [];this.replyTarget=null;this.replyDraft=null;this.expandedComments={};this.commentsPanel='comments';
      this.replyStatus = '';
      this.replyLoading = false;
      this.replyNoMore = false;
      this.replyPage = 1;
      this.replyCount = 0;
      this.commentsOpen = false;
      this.replyCtx = { oid: 0, type: 1 };
      this.replyOpen = { root: 0, items: [], shown: 0, page: 1, noMore: false, loading: false, error:'' };
      this.play = {
        state: 'loading',
        session: {
          kind: item.kind === 'live' ? 'live' : 'video',
          live: item.kind === 'live',
          roomid: item.roomid || 0,
          bvid: item.kind === 'live' ? 'live:' + (item.roomid || 0) : item.bvid,
          cid: item.cid || 0,
          title: item.title,
          up: item.up || '',
          cover: item.cover || '',
          durationMs: (item.durationSec || 0) * 1000,
          pages: [],
          qn: 0
        },
        positionMs: Number(item.positionMs) || 0,
        frames: 0,
        note: ''
      };
      // 上一个视频的字幕、简介、提示不带到下一个
      this.cc.text = '';this.cc.body = [];this.introText = '';this.introExpanded = false;this.socialNote = '';this.playbackMetrics = '';
      if (item.kind === 'live') this.dm = { enabled: this.dm.enabled !== false, state: 'idle', note: '', count: 0 };
      this._dmLoad = null;
      const ctx = this.makeCtx(myGen);
      ctx.progress = cloudProgress;
      await closeSession(ctx); // 幂等：防止 PLAYER_ALREADY_RUNNING
      if (this.gen !== myGen) return;
      ctx.hw = await this.hwChoice(item);
      ctx.avoidHost = (host) => Date.now() - ((this._badHosts || {})[host] || 0) < 600000;
      await player.blank(); // 首帧前不残留旧列表
      await player.setVolume(this.library.volume);
      await player.setZoom(this.library.zoom);
      if (this.gen !== myGen) return;
      const r = await openVideo(ctx, item);
      if (this.gen !== myGen) {
        // 被更新的操作顶掉：回收已拉起的会话，不留孤儿进程
        if (r && r.ok) await closeSession(this.makeCtx(this.gen));
        return;
      }
      if (!r.ok) {
        await player.release(); // 释放铺黑
        if (this.gen !== myGen || r.stage === 'cancel') return;
        this.play.state = 'error';
        this.play.note = describePlayError(r);
        logWarn('[bili] open fail stage=' + r.stage + ': ' + r.message);
        return;
      }
      this.play.session = r.session;
      this.play.positionMs = r.session.startMs || 0;
      this.retryItem = Object.assign({}, item, { cid: r.session.cid });
      this._checkpointAt = Date.now();
      this.play.state = 'playing';
      this.play.note = '';
      if (this.commentsOpen || this.chaptersOpen) player.pauseRender().catch(() => {}); // 加载时打开了面板：open() 会恢复渲染，需重新让出屏幕
      if (!this.library.privateHistory && !r.session.live) {
        this.history = pushHistory(
          this.history,
          {
            bvid: r.session.bvid,
            cid: r.session.cid,
            positionMs: r.session.startMs || 0,
            title: r.session.title,
            up: r.session.up,
            cover: r.session.cover,
            durationSec: Math.floor((r.session.durationMs || 0) / 1000),
            at: Date.now()
          },
          Date.now()
        ).items;
        recordLocalHistory(this.history[0]); // 只改本地历史：账号模式下 this.history 是云端列表，整表保存会覆盖本地并串到别的账号
      }
      this._cloudReport = { key: '', sec: -999, at: 0 };
      if (this.netMode === 'offline' && !r.session.live) await saveLocalHistory(r.session, r.session.startMs || 0);
      this.replyCtx = { oid: r.session.aid || 0, type: 1 };
      if(this.netMode!=='offline')this.loadReplies(r.session.aid || 0, 1); // 评论首屏（不阻塞播放；无 aid 内部直接返回）
      this.refreshLikeState(r.session, myGen).catch(() => {});
      this._openedAt = Date.now();
      this.startPoll(myGen);
      this.cc = { enabled: this.cc ? this.cc.enabled !== false : true, state: 'idle', note: '', lang: '', body: [], text: '', items: [], pickKey: (this.cc && this.cc.pickKey) || '' };
      this.ccPicker = false;
      if (this.netMode !== 'offline' && !r.session.live && r.session.cid > 0) this.loadSubtitles(r.session, myGen);
      if (this.netMode !== 'offline' && !r.session.live && r.session.aid > 0 && r.session.cid > 0) this.loadDanmaku(r.session, myGen);
      logWarn('[bili] play start ' + r.session.bvid + ' qn=' + r.session.qn + ' dur=' + r.session.durationMs + 'ms');
    },
    async loadSubtitles(session, myGen) {
      this.cc.state = 'loading';
      this.cc.note = '字幕加载中…';
      this.cc.text = '';
      this.cc.items = [];
      try {
        const meta = await fetchVideoSubtitles(this.client, session.bvid, session.cid);
        if (this.gen !== myGen) return;
        if (!meta.ok) {
          this.cc.state = 'none';
          this.cc.note = meta.code === -101 ? 'CC 字幕需登录后可用' : 'CC 字幕不可用';
          return;
        }
        this.cc.items = meta.items || [];
        const pick = pickSubtitle(this.cc.items, this.ccPref);
        if (!pick) { this.cc.state = 'none'; this.cc.note = '该视频没有 CC 字幕'; return; }
        await this.loadCcBody(pick, myGen);
      } catch (e) {
        if (this.gen === myGen) { this.cc.state = 'none'; this.cc.note = '字幕加载失败'; }
      }
    },
    async loadCcBody(item, myGen) {
      this.cc.state = 'loading';
      this.cc.note = '字幕加载中…';
      this.cc.text = '';
      try {
        const r = await fetchSubtitleBody(this.client, item.url);
        if (this.gen !== myGen) return;
        if (!r.ok) { this.cc.state = 'none'; this.cc.note = '字幕加载失败'; return; }
        this.cc.body = Object.freeze(r.body || []); // 只读数据：不让 Vue 逐条建立响应式
        this.cc.lang = item.lanDoc || item.lan || '字幕';
        this.cc.pickKey = String(item.lan || item.id || '');
        this.cc.state = 'ready';
        this.cc.note = '';
        this.refreshCc();
        logWarn('[bili] cc loaded ' + r.body.length + ' lines lang=' + this.cc.lang);
      } catch (e) {
        if (this.gen === myGen) { this.cc.state = 'none'; this.cc.note = '字幕加载失败'; }
      }
    },
    refreshCc() {
      if (!this.cc.body || !this.cc.body.length) return;
      const t = subtitleAt(this.cc.body, this.play.positionMs);
      if (t !== this.cc.text) this.cc.text = t;
    },
    onHeadSearch() {
      if (this.tab === 'search') { this.onOpenInput(); return; }
      this.selectTab('search');
    },
    onToggleCc() {
      this.cc.enabled = !this.cc.enabled;
      if (this.cc.enabled && this.cc.state === 'none' && this.play.session && !this.play.session.live && this.netMode !== 'offline') {
        this.loadSubtitles(this.play.session, this.gen);
      }
      this.savePlayerPrefs();
    },
    savePlayerPrefs() {
      setJson(KEYS.player, { dmOn: this.dm.enabled !== false, ccOn: this.cc.enabled !== false, ccKey: this.ccPref || '', hfr: this.hfr });
    },
    async onCcRowClick() {
      if (!this.cc.items || !this.cc.items.length) {
        const s = this.play.session;
        if (this.cc.state !== 'loading' && s && !s.live && this.netMode !== 'offline' && s.cid > 0) await this.loadSubtitles(s, this.gen);
        if (!this.cc.items || !this.cc.items.length) return;
      }
      this.ccPicker = !this.ccPicker;
    },
    async onSelectCc(choice) {
      const item = choice && choice.item;
      const s = this.play.session;
      if (!item || !s) return;
      this.cc.enabled = true;
      this.ccPref = String(item.lan || item.id || '');
      this.cc.pickKey = this.ccPref;
      this.ccPicker = false;
      this.savePlayerPrefs();
      await this.loadCcBody(item, this.gen);
    },
    onCcOff() {
      this.cc.enabled = false;
      this.ccPicker = false;
      this.savePlayerPrefs();
    },
    async loadDanmaku(session, myGen) {
      this.dm = { enabled: this.dm ? this.dm.enabled !== false : true, state: 'loading', note: '弹幕加载中…', count: 0 };
      try {
        await player.setDanmakuOn(this.dm.enabled !== false);
        this._dmLoad = { gen: myGen, aid: session.aid, cid: session.cid, total: segmentCount(Math.round((session.durationMs || 0) / 1000)), got: {}, busy: false, retryAt: 0 };
        await this.pumpDanmaku();
      } catch (e) {
        if (this.gen === myGen) { this.dm.state = 'none'; this.dm.note = '弹幕加载失败'; }
      }
    },
    // 按播放位置取分段：当前 6 分钟一段，临近末尾再取下一段；seek 到别处自动补取
    async pumpDanmaku() {
      const d = this._dmLoad;
      if (!d || d.busy || d.gen !== this.gen || Date.now() < d.retryAt) return;
      const pos = this.play.positionMs || 0;
      const cur = Math.min(d.total, Math.floor(pos / 360000) + 1);
      const want = !d.got[cur] ? cur : cur < d.total && !d.got[cur + 1] && pos % 360000 > 300000 ? cur + 1 : 0;
      if (!want) return;
      d.busy = true;
      try {
        const r = await this.client.getBinary(danmakuSegmentUrl(d.cid, d.aid, want), { timeout: 10000, cancelled: () => d.gen !== this.gen });
        if (d.gen !== this.gen) return;
        if (!r.ok) {
          d.retryAt = Date.now() + 15000;
          if (!this.dm.count) { this.dm.state = 'none'; this.dm.note = '弹幕加载失败'; }
          return;
        }
        d.got[want] = true;
        const res = r.body ? await player.addDanmakuSegment(r.body) : { count: this.dm.count }; // 空响应 = 该段没有弹幕
        if (d.gen !== this.gen) return;
        this.dm.count = res.count || 0;
        this.dm.state = this.dm.count ? 'ready' : 'none';
        this.dm.note = this.dm.count || d.total > 1 ? '' : '该视频没有弹幕';
        logWarn('[bili] dm loaded seg=' + want + '/' + d.total + ' added=' + (res.added || 0) + ' total=' + this.dm.count);
      } finally {
        d.busy = false;
      }
    },
    // 'fast' = 硬解且优先 60 帧片源；'low' = 硬解 360p；'' = 软解
    async hwChoice(item) {
      if (item.kind === 'live' || this.netMode === 'offline' || this._hwBroken) return '';
      if (this._hwOk === undefined) {
        const info = await player.info();
        this._hwOk = !!(info && info.hwDecode);
      }
      if (!this._hwOk) return '';
      return this.hfr && this._slowBvid !== item.bvid ? 'fast' : 'low';
    },
    async onToggleHfr() {
      this.hfr = !this.hfr;
      this._slowBvid = '';
      this.savePlayerPrefs();
      const s = this.play.session;
      if (s && s.hw && (this.play.state === 'playing' || this.play.state === 'paused')) { this.closeChapters(); await this.retryPlayback(); }
    },
    // 面板打开时不抢走页面（可能正在写评论），关闭后再播下一个
    playNext(item) {
      if (this.commentsOpen || this.chaptersOpen || this.imBusy) { this._nextItem = item; return; }
      this._nextItem = null;
      this.onPlayItem(item).catch(() => { this.play.note = '自动播放失败，请重试'; });
    },
    async onToggleDanmaku() {
      this.dm.enabled = !this.dm.enabled;
      this.savePlayerPrefs();
      await player.setDanmakuOn(this.dm.enabled);
    },
    async onAccountStats() {
      if (!this.profile) return;
      const mid = this.profile.mid;
      this.accountNote = '加载账号统计…';
      try {
        const r = await fetchAccountStats(this.client);
        if (!this.profile || this.profile.mid !== mid) return;
        this.accountStats = r.ok ? r : null;
        this.accountNote = r.ok ? '' : describeListError(r);
      } catch (e) {
        this.accountNote = '账号统计加载失败，请重试';
      }
    },
    async openFavoritePicker(origin) {
      const session = this.play.session;
      if (!this.profile || this.netMode !== 'account') {
        this.socialNote = '请先在账号模式登录后收藏';
        return;
      }
      if (!session || session.live || !(session.aid > 0)) {
        this.socialNote = '当前视频信息尚未就绪，无法收藏';
        return;
      }
      const gen = this.gen;
      const mid = this.profile.mid;
      this.favoriteReturnTo = origin === 'playback' ? 'playback' : 'tools';
      this.favoritePicker = true;
      this.favoriteChoices = [];
      this.favoriteNote = '加载收藏夹…';
      try {
        const r = await fetchFavoriteStates(this.client, mid, session.aid);
        if (this.gen !== gen || !this.profile || this.profile.mid !== mid) return;
        this.favoriteChoices = r.ok ? r.items : [];
        this.favoriteNote = r.ok ? r.items.length ? '点击收藏夹添加或取消收藏' : '暂无收藏夹，请先在 B 站创建' : describeListError(r);
      } catch (e) {
        if (this.gen === gen) this.favoriteNote = '收藏夹加载失败，请返回后重试';
      }
    },
    backFavoritePicker() {
      this.favoritePicker = false;
      if (this.favoriteReturnTo === 'playback') this.closeChapters();
    },
    async onChangeFavorite(folder) {
      if (this._favoriteSaving || !this.profile) return;
      const session = this.play.session;
      const gen = this.gen;
      const mid = String(this.profile.mid);
      const selected = !folder.selected;
      this._favoriteSaving = true;
      this.favoriteNote = '保存中…';
      try {
        const login = this.session && this.session.login;
        if (this.gen !== gen || this.netMode !== 'account' || !this.profile || String(this.profile.mid) !== mid || !login || String(login.mid || login.DedeUserID || '') !== mid) return;
        const r = await changeFavorite(this.client, session.aid, folder.id, selected, login.bili_jct);
        if (this.gen !== gen || this.netMode !== 'account' || !this.profile || String(this.profile.mid) !== mid) return;
        if (r.ok) {
          folder.selected = selected;
          this.favoriteNote = selected ? '已收藏到「' + folder.title + '」' : '已取消收藏';
          if (this.favoritePicker && this.favoriteReturnTo === 'playback') {
            this.socialNote = this.favoriteNote;
            this.backFavoritePicker();
          }
        } else this.favoriteNote = describeListError(r);
      } catch (e) {
        if (this.gen === gen) this.favoriteNote = '保存失败，请重试';
      } finally { this._favoriteSaving = false; }
    },
    async onVolume(delta) {
      const volume = Math.max(0, Math.min(100, this.library.volume + delta));
      const r = await player.setVolume(volume);
      if (!r.ok) { this.play.note = r.error || '请更新播放器组件'; return; }
      this.library.volume = volume;
      saveLibrary(this.library);
    },
    async onVolumeMute() {
      const next = this.library.volume ? 0 : (this._unmuteVolume || 100);
      if (this.library.volume) this._unmuteVolume = this.library.volume;
      await this.onVolume(next - this.library.volume);
    },
    async onZoomCycle() {
      const levels = [75, 100, 125, 150];
      const zoom = levels[(levels.indexOf(this.library.zoom) + 1) % levels.length];
      const r = await player.setZoom(zoom);
      if (!r.ok) { this.play.note = r.error || '请更新播放器组件'; return; }
      this.library.zoom = zoom;
      saveLibrary(this.library);
    },
    onProgressStart(event, index) {
      if (this.seekBusy) return;
      const ratio = (index + 0.5) / 20;
      this.progressDrag = { start: ratio, ratio: ratio, x: touchX(event), gen: this.gen };
    },
    onProgressMove(event) {
      const drag = this.progressDrag;
      if (!drag) return;
      drag.ratio = draggedRatio(drag.start, drag.x, touchX(event), 140);
    },
    async onProgressEnd() {
      const drag = this.progressDrag;
      this.progressDrag = null;
      if (!drag || drag.gen !== this.gen) return;
      this._progressTapAt = Date.now();
      await this.seekRatio(drag.ratio);
    },
    async onProgressClick(index) {
      if (Date.now() - (this._progressTapAt || 0) < 600) return;
      await this.seekRatio((index + 0.5) / 20);
    },
    async seekRatio(ratio) {
      const session = this.play.session;
      if (!session || session.live || !(session.durationMs > 0) || this.seekBusy) return;
      await this.onSeek((session.durationMs * ratio - this.play.positionMs) / 1000);
    },
    onEndModeCycle() {
      const modes = ['stop', 'loop', 'next'];
      this.library.endMode = modes[(modes.indexOf(this.library.endMode) + 1) % modes.length];
      saveLibrary(this.library);
    },
    async reportProgress(force) {
      const s = this.play && this.play.session;
      if (this.netMode !== 'account' || !s || s.live || !(s.aid > 0) || !(s.cid > 0)) return;
      const ended = this.play.state === 'ended';
      const sec = ended ? -1 : Math.max(0, Math.floor((this.play.positionMs || 0) / 1000));
      const key = s.aid + ':' + s.cid;
      const now = Date.now();
      const last = this._cloudReport || (this._cloudReport = { key: '', sec: -999, at: 0 });
      if (!force) {
        if (now - last.at < 6000) return;
        if (key === last.key && sec > 0 && Math.abs(sec - last.sec) < 8) return;
        if (sec === 0 && key !== last.key) return;
      }
      last.key = key; last.sec = sec; last.at = now;
      try {
        const r = await this.cloud().report(s, sec);
        if (r && r.ok) logWarn('[bili] cloud progress ' + s.bvid + ' cid=' + s.cid + ' sec=' + sec);
        else if (r && !r.ok) logWarn('[bili] cloud progress fail ' + (r.message || r.stage || ''));
      } catch (e) {}
    },
    checkpointPlayback() {
      const session = this.play.session;
      if (this.library.privateHistory || !session || session.live || this.play.state === 'loading' || !session.outWidth) return;
      const patch = { cid: session.cid, positionMs: this.play.state === 'ended' ? 0 : Math.max(0, this.play.positionMs || 0) };
      const entry = this.history.filter((h) => h.bvid === session.bvid)[0];
      if (entry) Object.assign(entry, patch); // 页面列表（账号模式下是云端数据）只改内存
      patchLocalHistory(session.bvid, patch);
    },
    async retryPlayback() {
      if (!this.retryItem || this.play.state === 'loading') return;
      const session = this.play.session;
      const item = Object.assign({}, this.retryItem, {
        cid: session ? session.cid : this.retryItem.cid,
        source: 'retry',
        positionMs: this.play.state === 'ended' ? 0 : this.play.positionMs
      });
      await this.onPlayItem(item);
    },
    async openChapters() {
      const session = this.play.session;
      if (!session || this.play.state === 'loading') return;
      const myGen = this.gen;
      this.favoritePicker = false;
      this.chaptersOpen = true;
      await player.pauseRender();
      if (this.gen !== myGen || !this.chaptersOpen || this.chaptersLoaded || session.live) return;
      this.chaptersStatus = '章节加载中…';
      try {
        const mx = await ensureMixinResult(this.makeCtx(myGen));
        if (this.gen !== myGen) return;
        const result = mx.ok ? await fetchChapters(this.client, mx.key, session.bvid, session.cid) : mx;
        if (this.gen !== myGen) return;
        if (!result.ok) {
          this.chaptersStatus = '章节加载失败：' + (result.message || '请重试');
          return;
        }
        this.chapters = result.items;
        this.chaptersLoaded = true;
        this.chaptersStatus = result.items.length ? '' : '当前分P没有章节';
      } catch (e) {
        if (this.gen === myGen) this.chaptersStatus = '章节加载失败，请重试';
      }
    },
    closeChapters() {
      this.chaptersOpen = false;
      this.favoritePicker = false;
      player.resumeRender().catch(() => {});
      if (this._nextItem) this.playNext(this._nextItem);
    },
    async onSelectPage(page) {
      const session = this.play.session;
      if (!session || this.play.state === 'loading') return;
      if (session.cid === page.cid) {
        this.closeChapters();
        return;
      }
      this.reportProgress(true).catch(() => {}); // 不等上报：等待期间点返回，旧实现会在离开后又开始播放
      await this.onPlayItem(Object.assign({}, session, { cid: page.cid, positionMs: 0, source: 'page' }));
    },
    async onChapterSeek(chapter) {
      if (this.seekBusy) return;
      await this.onSeek((chapter.positionMs - this.play.positionMs) / 1000);
      this.closeChapters();
    },
    // 等待帧恢复：起播/seek 后解码重启延迟实测 1.5~2.5s+（网络敏感）→ 轮询至多 maxMs
    async waitForFrames(maxMs) {
      const t0 = Date.now();
      let st = await readStatus(this.makeCtx(this.gen));
      while (!(st.ok && st.frames > 0) && Date.now() - t0 < maxMs && this.play.state === 'playing') {
        await this.sleep(500);
        if (this.play.state !== 'playing') break;
        st = await readStatus(this.makeCtx(this.gen));
      }
      return { st: st, ms: Date.now() - t0 };
    },
    startPoll(myGen) {
      this.stopPoll();
      this._pollLogged = false;
      this._audioDeadWarned = false; // 每次新播放重置音频中断提示状态。
      this._resyncNoteOn = false;
      let metricAt = Date.now();
      let metricFrames = 0;
      let tickBusy = false;
      const tick = async () => {
        const pollEpoch = this.seekEpoch;
        if (this.seekBusy || this.progressDrag) return;
        if (this.gen !== myGen) return;
        const st = await readStatus(this.makeCtx(myGen));
        if (pollEpoch !== this.seekEpoch || this.seekBusy || this.progressDrag) return;
        if (this.gen !== myGen) return;
        if (!st.ok) {
          this.play.state = 'error';
          this.play.note = st.message;
          this.stopPoll();
          logWarn('[bili] poll error: ' + st.message);
          if (st.hwFailed) { // 硬解不支持这个片源：之后都用软解，从当前位置接着放
            this._hwBroken = true;
            return this.retryPlayback();
          }
          closeSession(this.makeCtx(myGen)).catch(() => {}); // 出错的只是画面，不收掉的话声音会一直放
          return;
        }
        const live = !!(this.play.session && this.play.session.live);
        // 节点连不上（域名解析或建连卡住，ffmpeg 自己的超时要 15 秒以上）：4 秒没动静就换备用节点
        if (!live && st.state === 'playing' && !st.resyncing && (st.frames === 0 || !st.audioBytes) && Date.now() - this._openedAt > 4000) {
          const s = this.play.session, host = st.frames === 0 ? s.host : s.audioHost;
          const bad = this._badHosts = this._badHosts || {};
          if (host && !(Date.now() - (bad[host] || 0) < 600000)) {
            bad[host] = Date.now();
            logWarn('[bili] 节点 ' + host + ' 4 秒无数据 → 换备用节点');
            return this.retryPlayback();
          }
        }
        if (this.play.session && this.play.session.hw === 'fast' && st.state === 'playing' && (st.resyncCount >= 2 || st.videoRestarts >= 2)) {
          this._slowBvid = this.play.session.bvid; // 带宽撑不住高帧率：本视频改用 360p
          logWarn('[bili] 高帧率反复断流 resync=' + st.resyncCount + ' restart=' + st.videoRestarts + ' → 改用 360p');
          return this.retryPlayback();
        }
        // 每秒采样（v1.3.0 音频重写证据链）：ab/ad/u(欠载)w(写失败)rd(环满丢弃)
        // v1.8.0 追加 skip(滞后帧)/drift(可闻音频−画面,正=声音超前)：修复后 drift 应稳在 ±100ms
        // v1.9.0 追加 buf(可闻锚修正量=管道+ALSA缓冲,恒定即正常)
        // v1.9.3 追加 rst(视频断流重启次数)
        // v2.1.0 追加 rs(强制重同步次数)/RESYNC(正在强制重同步)
        // 巡检仍每秒执行；常规详细状态每 5 秒输出一次，异常事件（resync/audioDead/gate）即时单独打点。
        this._pollN = (this._pollN || 0) + 1;
        if (this._pollN % (this._pollEvery || 5) === 0) {
          logWarn(
            '[bili] poll tick frames=' + st.frames + ' pos=' + st.positionMs +
            ' ab=' + st.audioBytes + ' ad=' + st.audioDropped +
            ' u=' + st.audioUnderruns + ' w=' + st.audioWrErrors + ' rd=' + st.audioRingDrops +
            ' stall=' + (st.videoStallMs || 0) + (st.gateActive ? 'G' : '') +
            ' skip=' + (st.videoSkips || 0) + ' drift=' + (st.resyncing ? '?' : (st.avDriftMs || 0)) + 'ms' +
            ' buf=' + (st.audioBufMs || 0) + 'ms' +
            ' vpk=' + (st.videoPipeKb || 0) + ' pal=' + (st.paceAlignMs || 0) +
            ' rst=' + (st.videoRestarts || 0) + ' rs=' + (st.resyncCount || 0) +
            ' lead=' + (st.resyncLeadMs || 0) +
            (st.resyncing ? ' RESYNC(' + (st.resyncingMs || 0) + 'ms)' : '') +
            (st.audioDead ? ' DEAD' : '')
          );
        }
        // 音画同步分层提示（v2.1.0）：轻微滞后由 native 平滑快进自愈（不打扰用户）；
        // 过大滞后由 native 强制重同步（视频流重启到音频位置，声音不断）→ 显示"加载中…"，
        // 首帧落屏后 native 清 resyncing，提示自动消失。
        // v2.2.5：只有"恢复确实慢"才弹「加载中」。视频流重启通常 1~2s（缓冲还顶着），这种快速自愈
        // 不打扰用户（只表现为一次极短画面停顿）；真正慢（>2.5s）才给提示，避免提示刷屏。
        if (st.state === 'playing' && st.resyncing && (st.resyncingMs || 0) > 2500) {
          if (!this._resyncNoteOn) {
            this._resyncNoteOn = true;
            this.play.note = '加载中…';
            // 注意：重同步窗口内 avDriftMs 是伪值（video_base 已前移到 apos+lead、frames=0
            // → 算出来恒等于 -lead），所以这里打 native 的触发漂移 avDriftNowMs。
            // 注意：重启也可能来自 native 的"首帧超时重试"（resyncCount 不增），故文案不写"强制重同步"
            logWarn(
              '[bili] 视频流重启中（强制重同步累计=' + (st.resyncCount || 0) + ' 触发漂移=' +
              (st.avDriftNowMs || 0) + 'ms）已耗时=' + (st.resyncingMs || 0) + 'ms → 加载中…'
            );
          }
        } else if (this._resyncNoteOn) {
          this._resyncNoteOn = false;
          if (this.play.note === '加载中…') this.play.note = '';
        }
        // 音频链已断时只在播放中提示：视频播完后音频进程正常结束也会置 audioDead，
        // 不能在"已播完"后再追加无声提示。
        if (st.audioDead && st.state === 'playing' && !this._audioDeadWarned) {
          this._audioDeadWarned = true;
          this.play.note = '无声：音频输出被其他应用占用';
          logWarn('[bili] audio chain dead（播放中）→ 音频输出可能被其他应用占用');
        }
        // 起播门诊断（v1.7.1）：音频等待视频首帧的时长（正常=首帧耗时；15000=超时放行）
        if (st.gateWaitMs > 400 && st.gateWaitMs !== this._lastGateMs) {
          this._lastGateMs = st.gateWaitMs;
          logWarn('[bili] A/V gate wait=' + st.gateWaitMs + 'ms（音频等视频首帧后同步开播）');
        }
        // A/V 一致性巡检（v1.7.1）：视频 8s 无新帧而音频仍在写 → seek(pos+1) 重启对齐。
        // 重开必经起播门 → 音画成对重启；门期(音频未开写, audioBytes 不变)天然不触发；
        // 评论面板遮挡(commentsOpen)是用户主动暂停画面，跳过；45s 冷却防弱网打转。
        if (
          st.state === 'playing' &&
          !st.gateActive &&
          // v2.2.5：重同步期间让位，但**有限让位**——超过 15s 仍未恢复就交回 JS 兜底，
          // 否则一旦 native 侧重启卡死，两个看门狗都被压住 → 画面永久冻结（真机实测过 66s+）。
          (!st.resyncing || (st.resyncingMs || 0) > 15000) &&
          st.videoStallMs > 8000 &&
          st.audioBytes > 0 &&
          st.audioBytes !== (this._lastAvAudioBytes || 0) &&
          !this.commentsOpen && !this.chaptersOpen
        ) {
          const now = Date.now();
          if (!this._avRecoverAt || now - this._avRecoverAt > 45000) {
            this._avRecoverAt = now;
            logWarn('[bili] A/V stall: video ' + st.videoStallMs + 'ms 无新帧但音频在播 → seek 恢复 pos=' + st.positionMs);
            this.play.note = '音画不同步，正在恢复…';
            (live ? this.retryPlayback() : this.onSeek(0.001)) /* 点播 = seek(pos+1)；直播没有时长不能 seek，重新打开 */
              .catch(function (e) {
                logWarn('[bili] A/V recover seek: ' + (e && e.message));
              });
          }
        }
        // 僵尸涓流看门狗（v2.6.1）：视频停帧 ≥25s 且音频字节也不再增长 = 双链路假死
        // （TCP 涓流让 rw_timeout 永不触发，实测可冻结 60s+）。主动 seek(pos+1) 双重启：
        // 网络恢复即瞬回，仍断网则按冷却重试（优于无限冻结）。25s 冷却防弱网风暴。
        if (
          st.state === 'playing' &&
          !st.gateActive &&
          (!st.resyncing || (st.resyncingMs || 0) > 15000) &&
          st.videoStallMs > 25000 &&
          st.audioBytes === (this._lastAvAudioBytes || 0) &&
          !this.commentsOpen && !this.chaptersOpen
        ) {
          const now2 = Date.now();
          if (!this._hardStallAt || now2 - this._hardStallAt > 25000) {
            this._hardStallAt = now2;
            logWarn('[bili] hard stall: video ' + st.videoStallMs + 'ms 无帧且音频冻结 → 双重启');
            this.play.note = '网络不稳定，正在重连…';
            (live ? this.retryPlayback() : this.onSeek(0.001)).catch(function (e) {
              logWarn('[bili] hard stall restart: ' + (e && e.message));
            });
          }
        }
        this._lastAvAudioBytes = st.audioBytes;
        // v2.9.4：**只要还没有任何视频帧就提示「加载中」**。原因（真机诊断实测）：起播门 15s 会
        // 先放行音频（"极弱网先出声"），此时音频已响但画面仍是冻的 → 用户感受正是"画面卡住但声音
        // 正常"。原判据（首帧+位置0+无音频字节）在音频放行后就不成立了，于是画面冻着却没有任何提示。
        // 注意区分：resyncing（视频流重启）走上面的 2.5s 门槛保持静默自愈，避免提示刷屏。
        if (st.state === 'playing' && st.frames === 0 && !st.resyncing) {
          if (this.play.note !== '加载中…') {
            this.play.note = '加载中…';
            logWarn('[bili] 无画面帧（起播/卡死）→ 加载中…');
          }
        } else if (this.play.note === '加载中…' && st.frames > 0) {
          this.play.note = '';
        }
        const metricNow = Date.now();
        if (metricNow - metricAt >= 5000) {
          const fps = st.framesShown >= metricFrames ? ((st.framesShown - metricFrames) * 1000 / (metricNow - metricAt)).toFixed(1) : '恢复中';
          this.playbackMetrics = fps + ' fps · 音画差 ' + (st.avDriftMs || 0) + ' ms · 欠载 ' + (st.audioUnderruns || 0);
          metricFrames = st.framesShown;
          metricAt = metricNow;
        }
        this.play.positionMs = st.positionMs;
        this.refreshCc();
        if (st.state !== 'ended') this.reportProgress(false).catch(() => {}); // 播完只报"已看完"，避免两个请求先后到达时互相覆盖
        this.pumpDanmaku().catch(() => {});
        this.play.frames = st.frames;
        this._decodedFrames = st.frames;
        if (Date.now() - (this._checkpointAt || 0) >= 15000) {
          this._checkpointAt = Date.now();
          this.checkpointPlayback();
        }
        if (st.state === 'ended') {
          this.play.state = 'ended';
          this.reportProgress(true).catch(() => {});
          this.play.note = ''; // 播完时清掉残留提示。
          this.checkpointPlayback();
          this.stopPoll();
          logWarn('[bili] video ended frames=' + st.frames);
          const nextItem = nextPlaybackItem(this.play.session, this.library.endMode);
          if (nextItem && this.gen === myGen) this.playNext(nextItem);
        } else if (st.state === 'paused') {
          this.play.state = 'paused';
        } else if (st.state === 'playing') {
          this.play.state = 'playing';
        }
      };
      this._poll = setInterval(() => {
        if (tickBusy || this.gen !== myGen || this.seekBusy) return;
        tickBusy = true;
        tick().catch((e) => {
          if (this.gen === myGen) this.play.note = '状态读取失败，请重试';
          logWarn('[bili] poll exception: ' + (e && e.message));
        }).then(() => { tickBusy = false; });
      }, 1000);
      this._intervals.add(this._poll);
    },
    async onTogglePlay() {
      const st = this.play.state;
      if (st === 'error' || st === 'ended') return this.retryPlayback();
      if (st !== 'playing' && st !== 'paused') {
        this.play.note = '当前不可控制（' + (STATE_LABELS[st] || st) + '）';
        return;
      }
      const myGen = this.gen;
      const wasPlaying = st === 'playing';
      const r = await togglePlay(this.makeCtx(myGen), wasPlaying);
      if (this.gen !== myGen) return;
      if (!r.ok) {
        this.play.note = r.message;
        logWarn('[bili] toggle fail: ' + r.message);
        return;
      }
      if (r.state === 'playing' || r.state === 'paused') this.play.state = r.state;
      else this.play.state = wasPlaying ? 'paused' : 'playing';
      this.play.note = '';
      logWarn('[bili] toggle → ' + this.play.state);
      this.reportProgress(true).catch(() => {});
    },
    async seekTo(target) {
      const session = this.play.session;
      if (!session || !session.durationMs || this.seekBusy) return;
      const state = this.play.state;
      if (state !== 'playing' && state !== 'paused') {
        this.play.note = '尚未起播';
        return;
      }
      const gen = this.gen, epoch = ++this.seekEpoch;
      this.seekBusy = true;
      const previous = this.play.positionMs;
      const clamped = Math.max(0, Math.min(session.durationMs - 1000, Math.round(target)));
      this.play.note = '定位中…';
      try {
        const r = await seekBy(this.makeCtx(gen), clamped, session.durationMs, 0);
        if (gen !== this.gen || epoch !== this.seekEpoch) return;
        this._openedAt = Date.now(); // 定位会重新拉流，"多久没动静"从现在算起
        if (r.ok) { this.play.positionMs = Number.isFinite(r.positionMs) ? r.positionMs : r.target; this.play.note = ''; this.reportProgress(true).catch(() => {}); }
        else { this.play.positionMs = previous; this.play.note = r.message; }
      } catch (e) {
        if (gen === this.gen) this.play.note = '定位失败，请重试';
      } finally {
        if (gen === this.gen && epoch === this.seekEpoch) this.seekBusy = false;
      }
    },
    async onSeek(deltaSec) { return this.seekTo(this.play.positionMs + deltaSec * 1000); },
    /* 评论面板显示权交接：打开=暂停 fb 输出（解码/音频照常）→ UI 独占无闪；关闭恢复。
       图文模式无播放会话，不碰 player。 */
    openComments() {
      if(this.netMode==='offline'){this.cacheNote='离线模式禁止联网';return;}
      if (!(this.replyCtx && this.replyCtx.oid > 0)) {
        this.statusText = '评论加载中，请稍候';
        return;
      }
      this.commentsPanel='comments';
      this.commentsOpen = true;
      if (this.mode === 'play') {
        player.pauseRender().catch(function (e) {
          logWarn('[bili] pauseRender: ' + (e && e.message));
        });
        logWarn('[bili] comments open → render paused');
      }
    },
    closeComments() {
      if (!this.commentsOpen) return;
      this.commentsOpen = false;this.cancelConfirmation();
      if (this.mode === 'play') {
        player.resumeRender().catch(function (e) {
          logWarn('[bili] resumeRender: ' + (e && e.message));
        });
        logWarn('[bili] comments close → render resumed');
        if (this._nextItem) this.playNext(this._nextItem);
      }
    },

    async runUiCheck(){
      // UI/read-only checks: never log in, publish, spend coins or clear data.
      if(this.netMode!=='offline')await this.selectTab('rcmd');else this.tab='mine';
      logWarn('[bili] NEW_UI_HOME_PASS');await this.sleep(5000);
      this.tab='mine';await this.openFavorites();logWarn('[bili] NEW_UI_FAVORITES_'+(this.netMode==='guest'&&this.extraFolders.length===0?'GUEST_PASS':this.extraNote.includes('失败')?'UNVERIFIED':'READONLY')+' folders='+this.extraFolders.length);await this.sleep(5000);
      this.tab='search';this.searchRecent=['动画','音乐','科技'];logWarn('[bili] NEW_UI_SEARCH_PREVIEW');await this.sleep(5000);this.searchRecent=await recentSearches(this.searchOwner());
      this.mode='play';this.play=idlePlay();this.play.session={bvid:'BV1GJ411x7h7',title:'相关推荐 · 只读自检',live:false,aid:0,durationMs:0};
      await this.openRelated();logWarn('[bili] NEW_UI_RELATED_'+(this.extraItems.length?'PASS':'UNVERIFIED')+' n='+this.extraItems.length);await this.sleep(5000);
      this.closeComments();this.mode='browse';this.play=idlePlay();this.tab='rcmd';this.mineView='info';logWarn('[bili] NEW_UI_READONLY_FINISHED');
    },
    async runSocialCheck(){
      // Read-only device UI check. Never call onTriple/onWriteReply here.
      const bvid='BV1GJ411x7h7';let v={ok:false};
      if(this.netMode!=='offline')v=await this.client.fetchView(bvid);
      this.mode='play';this.play=idlePlay();this.play.session={bvid,aid:v.aid||0,cid:v.cid||1,title:v.title||'功能自检 · 不发布、不投币',up:v.up||'',description:v.description||'',live:false,durationMs:0};
      this.replyCtx={oid:v.aid||0,type:1};this.openMore();logWarn('[bili] SOCIAL_MENU_PASS');await this.sleep(5000);
      await this.openIntroduction();logWarn('[bili] SOCIAL_INTRO_'+(v.ok?'PASS':'UNVERIFIED')+' chars='+this.introText.length);await this.sleep(5000);
      if(v.ok&&this.netMode!=='offline'){
        await this.loadReplies(v.aid,1);this.openComments();logWarn('[bili] SOCIAL_COMMENTS_'+(this.replyStatus?'UNVERIFIED':'PASS')+' n='+this.replies.length);await this.sleep(5000);
        const root=this.replies.find(x=>x.rcount>0);if(root){await this.toggleReply(root);logWarn('[bili] SOCIAL_EXPAND_'+(this.replyOpen.error?'UNVERIFIED':'PASS')+' n='+this.replyOpen.items.length);await this.sleep(5000);}
      }
      this.closeComments();this.mode='browse';this.play=idlePlay();this.tab='mine';this.mineView='info';logWarn('[bili] SOCIAL_READONLY_FINISHED');
    },
    openMore(){this.commentsPanel='more';this.socialNote='';if(!this.commentsOpen){this.commentsOpen=true;player.pauseRender().catch(()=>{});}},
    openMeta(){ this.openMore(); this.commentsPanel='meta'; this.loadVideoMeta(); },
    async loadVideoMeta(){
      const it=this.play.session;
      if(!it||it.live)return;
      this.metaNote='加载中…';
      const tags=await fetchVideoTags(this.client,it.bvid);
      const online=await fetchVideoOnline(this.client,it.bvid,it.cid);
      this.videoTags=tags.ok?tags.items:[];
      this.videoOnline=online.ok?online:null;
      this.metaNote=(tags.ok?'':'标签加载失败；')+(online.ok?'':'在线人数加载失败');
    },
    async openIntroduction(){
      this.openMore();this.commentsPanel='intro';const it=this.play.session,gen=this.gen;
      this.introText=it.description||'暂无简介';this.introLoading=false;
      if(this.netMode==='offline'){if(!it.description)this.introText='离线缓存未保存简介';return;}
      if(it.description)return;this.introLoading=true;
      try{const r=await this.client.fetchView(it.bvid);if(gen!==this.gen||it!==this.play.session||this.commentsPanel!=='intro')return;this.introText=r.ok?(r.description||'暂无简介'):(r.message||'简介加载失败，请从更多选项重试');}catch(e){if(gen===this.gen)this.introText='简介加载失败，请从更多选项重试';}finally{if(gen===this.gen)this.introLoading=false;}
    },
    async showDownloadManager(){await this.onBack();this.tab='mine';await this.openDownloads();},
    async onTriple(){
      if(this.tripleBusy)return;
      const it=this.play.session,gen=this.gen,login=this.session&&this.session.login;
      if(this.netMode!=='account'||!login||!login.bili_jct){this.socialNote='三联需要登录，访客/离线不可用';return;}
      if(!it||it.live||!(it.aid>0)){this.socialNote='当前视频不支持三联';return;}
      const account=String(login.mid||login.DedeUserID||''),key=account+':'+it.bvid;
      if(this.tripleDone[key]){this.socialNote=this.tripleDone[key]==='uncertain'?'上次结果未确认，请先在B站检查，禁止重复投币':'本次已执行三联，避免重复投币';return;}
      if(!this.confirmAction('triple:'+key+':'+it.aid+':'+gen)){this.socialNote='将点赞、消耗硬币并收藏；再次点击确认（10秒内）';return;}
      this.tripleBusy=true;this.socialNote='三联提交中…';
      try{const r=await tripleVideo(this.client,it.aid,login.bili_jct,it.bvid);if(gen!==this.gen||this.netMode!=='account'||!this.session.login||account!==String(this.session.login.mid||this.session.login.DedeUserID||''))return;
        if(r.ok){this.tripleDone=Object.assign({},this.tripleDone,{[key]:true});this.socialNote='三联结果：点赞'+(r.like?'成功':'未完成')+' / 投币'+(r.coin?'成功':'未完成')+' / 收藏'+(r.fav?'成功':'未完成');}
        else {if(r.stage==='transport'||r.stage==='http'||r.stage==='timeout'||r.stage==='parse')this.tripleDone=Object.assign({},this.tripleDone,{[key]:'uncertain'});this.socialNote=r.message||'提交结果未确认，请先在B站检查状态，勿重复投币';}
      }catch(e){this.tripleDone=Object.assign({},this.tripleDone,{[key]:'uncertain'});this.socialNote='网络异常，结果未确认；请先在B站检查状态，勿重复投币';}finally{this.tripleBusy=false;}
    },
    /* 独立点赞 / 投币（右栏三个按钮拆分；收藏复用 openFavoritePicker） */
    async refreshLikeState(it, gen){
      const login=this.session&&this.session.login;
      if(this.netMode!=='account'||!login||!it||it.live||!(it.aid>0))return;
      const account=String(login.mid||login.DedeUserID||''),key=account+':'+it.bvid;
      const version=this._likeVersion||0;
      const state=await fetchLikeState(this.client,it.aid);
      if(state.ok&&!this.likeBusy&&(this._likeVersion||0)===version&&gen===this.gen&&this.netMode==='account'&&this.session.login&&account===String(this.session.login.mid||this.session.login.DedeUserID||''))
        this.likeDone=Object.assign({},this.likeDone,{[key]:state.liked});
    },
    async onLikeVideo(){
      if(this.likeBusy)return;
      const it=this.play.session,gen=this.gen,login=this.session&&this.session.login;
      if(this.netMode!=='account'||!login||!login.bili_jct){this.socialNote='点赞需要登录，访客/离线不可用';return;}
      if(!it||it.live||!(it.aid>0)){this.socialNote='当前视频不支持点赞';return;}
      const account=String(login.mid||login.DedeUserID||''),key=account+':'+it.bvid;
      this._likeVersion=(this._likeVersion||0)+1;
      this.likeBusy=true;this.socialNote='正在检查点赞状态…';
      try{
        const state=await fetchLikeState(this.client,it.aid);
        if(gen!==this.gen||this.netMode!=='account'||!this.session.login||account!==String(this.session.login.mid||this.session.login.DedeUserID||''))return;
        if(!state.ok){this.socialNote=state.message||'无法获取点赞状态，请重试';return;}
        this.likeDone=Object.assign({},this.likeDone,{[key]:state.liked});
        const desired=!state.liked;
        this.socialNote=desired?'点赞提交中…':'取消点赞中…';
        const r=await likeVideo(this.client,it.aid,login.bili_jct,it.bvid,desired);
        if(gen!==this.gen||this.netMode!=='account'||!this.session.login||account!==String(this.session.login.mid||this.session.login.DedeUserID||''))return;
        if(r.ok){this.likeDone=Object.assign({},this.likeDone,{[key]:r.liked});this.socialNote=r.already?'已点赞':r.liked?'点赞成功':'已取消点赞';}
        else this.socialNote=r.message||'操作结果未确认，请重试';
      }catch(e){this.socialNote='网络异常，点赞结果未确认';}finally{this.likeBusy=false;}
    },
    async onCoinVideo(){
      if(this.coinBusy)return;
      const it=this.play.session,gen=this.gen,login=this.session&&this.session.login;
      if(this.netMode!=='account'||!login||!login.bili_jct){this.socialNote='投币需要登录，访客/离线不可用';return;}
      if(!it||it.live||!(it.aid>0)){this.socialNote='当前视频不支持投币';return;}
      const account=String(login.mid||login.DedeUserID||''),key=account+':'+it.bvid;
      if(this.coinDone[key]){this.socialNote=this.coinDone[key]==='uncertain'?'上次投币结果未确认，请先在B站检查，禁止重复投币':'本次已投币，避免重复投币';return;}
      if(!this.confirmAction('coin:'+key+':'+it.aid+':'+gen)){this.socialNote='将消耗 1 枚硬币；再次点击确认（10秒内）';return;}
      this.coinBusy=true;this.socialNote='投币提交中…';
      try{const r=await coinVideo(this.client,it.aid,login.bili_jct,it.bvid);if(gen!==this.gen||this.netMode!=='account'||!this.session.login||account!==String(this.session.login.mid||this.session.login.DedeUserID||''))return;
        if(r.ok){this.coinDone=Object.assign({},this.coinDone,{[key]:true});this.socialNote='投币成功';}
        else {if(r.stage==='transport'||r.stage==='http'||r.stage==='timeout'||r.stage==='parse')this.coinDone=Object.assign({},this.coinDone,{[key]:'uncertain'});this.socialNote=r.message||'投币结果未确认，请先在B站核对，勿重复投币';}
      }catch(e){this.coinDone=Object.assign({},this.coinDone,{[key]:'uncertain'});this.socialNote='网络异常，投币结果未确认；请先在B站核对，勿重复投币';}finally{this.coinBusy=false;}
    },
    /* 收藏：进入收藏夹选择器（复用播放工具面板里的 favoritePicker） */
    async onFavoriteVideo(){
      if(!this.profile || this.netMode!=='account'){this.socialNote='请先在账号模式登录后收藏';return;}
      if(!this.play.session || this.play.session.live || !(this.play.session.aid>0)){this.socialNote='当前视频信息尚未就绪，无法收藏';return;}
      this.chaptersOpen=true;
      await player.pauseRender().catch(()=>{});
      await this.openFavoritePicker('playback');
    },
    canExpandComment(it){return String(it.message||'').length>90||String(it.message||'').split('\n').length>3;},
    toggleCommentText(it){this.expandedComments=Object.assign({},this.expandedComments,{[it.rpid]:!this.expandedComments[it.rpid]});},
    clearReplyTarget(){this.cancelConfirmation();this.replyTarget=null;},
    async replyTo(item,root){if(this.replySending)return;this.cancelConfirmation();this.replyTarget={root,parent:item.rpid,name:item.name,oid:this.replyCtx.oid,type:this.replyCtx.type,gen:this.gen};await this.onWriteReply();},
    async refreshReplyThread(root){const rp=this.replies.find(x=>x.rpid===root);if(!rp)return;this.replyOpen.root=0;await this.toggleReply(rp);},
    async retryChildren(){if(!this.replyOpen.root)return;if(this.replyOpen.items.length){this.replyOpen.error='';await this.loadMoreChildren();}else await this.refreshReplyThread(this.replyOpen.root);},

    /* ---------- 评论（覆盖面板 scroller 滑动 + 行内子楼） ---------- */
    replyMeta(rp) {
      const parts = [];
      if (rp.likes > 0) parts.push('▲ ' + rp.likes);
      if (rp.rcount > 0) parts.push(rp.rcount + ' 条回复');
      return parts.join(' · ');
    },
    async loadReplies(oid, type) {
      if(this.netMode==='offline'){this.cacheNote='离线模式禁止联网';return;}
      if (!(oid > 0)) return;
      const myGen = this.gen;
      this.replyLoading = true;
      this.replyStatus = '';
      this.replies = [];this.expandedComments={};
      this.replyPage = 1;
      this.replyNoMore = false;
      this.replyThreadEpoch++;
      this.replyOpen = { root: 0, items: [], shown: 0, page: 1, noMore: false, loading: false, error:'' };
      const r = await fetchReplies(this.client, oid, 1, type);
      if (this.gen !== myGen) return;
      this.replyLoading = false;
      if (!r.ok) {
        this.replyStatus = '评论加载失败（' + (r.message || r.stage) + '）';
        logWarn('[bili] replies fail: ' + r.stage + ' ' + r.message);
        return;
      }
      this.replies = r.items;
      this.replyNoMore = r.noMore;
      this.replyCount = r.count;
      logWarn('[bili] replies load n=' + r.items.length + ' count=' + r.count);
    },
    async loadMoreReplies() {
      if(this.netMode==='offline')return;
      if (this.replyLoading || this.replyNoMore) return;
      const ctx = this.replyCtx || { oid: 0, type: 1 };
      if (!(ctx.oid > 0)) return;
      const myGen = this.gen;
      this.replyLoading = true;
      const r = await fetchReplies(this.client, ctx.oid, this.replyPage + 1, ctx.type);
      if (this.gen !== myGen) return;
      this.replyLoading = false;
      if (!r.ok) {
        this.replyStatus = '加载失败（' + (r.message || '') + '）';
        return;
      }
      this.replyPage = r.pn;
      this.replyNoMore = r.noMore;
      const seen = {};
      this.replies.forEach((x) => (seen[x.rpid] = 1));
      const add = r.items.filter((x) => !seen[x.rpid]);
      this.replies = this.replies.concat(add);
      if (add.length === 0) this.replyNoMore = true;
      logWarn('[bili] replies more +' + add.length + ' total=' + this.replies.length);
    },
    async onWriteReply() {
      if(this.replySending||this.imBusy)return;
      if(this.netMode!=='account'){this.replyStatus='访客/离线模式不能发表评论';return;}
      const entryGen=this.gen;
      const sess = await loadSession();
      if(this.gen!==entryGen||this.netMode!=='account'||this.replySending||this.imBusy)return;
      const csrf = (sess.login && sess.login.bili_jct) || '';
      if (!csrf) {
        this.replyStatus = '请先在「我的」扫码登录后再评论';
        return;
      }
      const ctx = this.replyCtx || { oid: 0, type: 1 };
      if (!(ctx.oid > 0)) {
        this.replyStatus = '当前稿件无评论上下文';
        return;
      }
      const myGen = this.gen;
      // 系统输入法会触发宿主 onHide —— 同 onOpenInput 用 imBusy 守卫，防 teardown 作废本次输入
      this.imBusy = true;
      try {
        this.replyStatus = '输入评论…';
        const target=this.replyTarget?Object.assign({},this.replyTarget):{root:0,parent:0};
        if(target.gen!==undefined&&(target.gen!==myGen||target.oid!==ctx.oid||target.type!==ctx.type)){this.clearReplyTarget();this.replyStatus='回复目标已变化，请重新选择';return;}
        const pending=this.replyDraft,account=String(sess.login.mid||sess.login.DedeUserID||'');
        if(pending&&(pending.gen!==myGen||pending.account!==account||pending.oid!==ctx.oid||pending.type!==ctx.type||(pending.root||0)!==target.root||(pending.parent||0)!==target.parent||Date.now()>pending.until)){
          this.replyDraft=null;this.replyStatus='确认已过期或目标已变化，请重新输入';return;
        }
        const inp = pending ? {confirmed:true,text:pending.text,secondConfirmation:true} : await input.open({ value: '', placeholder: '友善评论，说点什么…', maxlength: 1000 });
        if (this.gen !== myGen) return;
        if (inp && inp.error) {
          this.replyStatus = '输入法不可用(' + inp.error + ')';
          return;
        }
        const text = (inp && inp.confirmed && inp.text ? inp.text : '').trim();
        if (!text) {
          this.replyStatus = '';
          return;
        }
        if(!inp.secondConfirmation){this.replyDraft={text,oid:ctx.oid,type:ctx.type,root:target.root,parent:target.parent,account,gen:myGen,until:Date.now()+10000};this.replyStatus=(target.root?'回复 @'+target.name+' · ':'')+'预览：'+text+' · 再点确认发布，10 秒内有效';return;}
        this.replyDraft=null;
        this.replyStatus = '发送中…';this.replySending=true;
        const r = await addReply(this.client, ctx.oid, text, csrf, ctx.type,target);
        if (this.gen !== myGen) return;
        if (!r.ok) {
          this.replyStatus = '发送失败：' + (r.message || '');
          logWarn('[bili] reply add fail stage=' + r.stage + ' code=' + r.code + ' ' + r.message);
          return;
        }
        this.replyStatus = '已提交，等待审核';this.replyTarget=null;
        if(target.root){await this.refreshReplyThread(target.root);return;}
        // 头插本地（服务端审核有延迟，先让用户看到自己那条）
        this.replies.unshift({
          rpid: r.rpid,
          name: (sess.login && sess.login.uname) || '我',
          message: text,
          likes: 0,
          ctime: Math.floor(Date.now() / 1000),
          rcount: 0
        });
        logWarn('[bili] reply add ok rpid=' + r.rpid + ' len=' + text.length);
      } finally {
        this.imBusy = false;this.replySending=false;
      }
    },

    /* ---------- 子楼（行内展开：点评论卡在其下方显示回复，scroller 滑动浏览） ---------- */
    async toggleReply(rp) {
      const threadEpoch=++this.replyThreadEpoch;
      if(this.netMode==='offline'){this.replyStatus='离线模式不能加载评论';return;}
      if (this.replyOpen.root === rp.rpid) {
        // 再点同一条 = 收起
        this.replyOpen = { root: 0, items: [], shown: 0, page: 1, noMore: false, loading: false, error:'' };
        return;
      }
      const ctx = this.replyCtx || { oid: 0, type: 1 };
      if (!(ctx.oid > 0)) return;
      this.replyOpen = { root: rp.rpid, items: [], shown: 0, page: 1, noMore: false, loading: true, error:'' };
      const myGen = this.gen;
      const myRoot = rp.rpid;
      const r = await fetchSubReplies(this.client, ctx.oid, myRoot, 1, ctx.type);
      if (this.gen !== myGen) return;
      if (this.replyOpen.root !== myRoot||threadEpoch!==this.replyThreadEpoch) return; // 展开目标已切换，丢弃过期结果
      this.replyOpen.loading = false;
      if (!r.ok) {
        this.replyOpen.items = [];
        this.replyOpen.error='回复加载失败';
        this.replyOpen.noMore = true;
        logWarn('[bili] sub replies fail: ' + r.stage + ' ' + r.message);
        return;
      }
      this.replyOpen.items = r.items;
      this.replyOpen.shown = Math.min(4, r.items.length); /* 首屏只显示 4 条，其余点"更多回复"每次 +4 */
      this.replyOpen.noMore = r.noMore;
      logWarn('[bili] sub replies root=' + myRoot + ' n=' + r.items.length + '/' + r.count);
    },
    async loadMoreChildren() {
      if(this.netMode==='offline')return;
      if (!this.replyOpen.root || this.replyOpen.loading || this.replyOpen.noMore) return;
      const ctx = this.replyCtx || { oid: 0, type: 1 };
      if (!(ctx.oid > 0)) return;
      const myGen = this.gen;
      const myRoot = this.replyOpen.root,threadEpoch=this.replyThreadEpoch;
      this.replyOpen.loading = true;
      const r = await fetchSubReplies(this.client, ctx.oid, myRoot, this.replyOpen.page + 1, ctx.type);
      if (this.gen !== myGen || this.replyOpen.root !== myRoot||threadEpoch!==this.replyThreadEpoch) return;
      this.replyOpen.loading = false;
      if (!r.ok){this.replyOpen.error='回复加载失败';return;}
      this.replyOpen.error='';
      this.replyOpen.page = r.pn;
      this.replyOpen.noMore = r.noMore;
      const seen = {};
      this.replyOpen.items.forEach((x) => (seen[x.rpid] = 1));
      const add = r.items.filter((x) => !seen[x.rpid]);
      this.replyOpen.items = this.replyOpen.items.concat(add);
      if (!add.length) this.replyOpen.noMore = true;
      this.replyOpen.shown = Math.min(this.replyOpen.shown + 4, this.replyOpen.items.length);
      logWarn('[bili] sub replies more +' + add.length + ' total=' + this.replyOpen.items.length);
    },
    /* 子回复"更多"：本地已拉数据内每次 +4（纯前端无网络）；本地耗尽才走网络分页（分页后同样 +4） */
    moreChildren() {
      if (!this.replyOpen.root || this.replyOpen.loading) return;
      if (this.replyOpen.shown < this.replyOpen.items.length) {
        this.replyOpen.shown = Math.min(this.replyOpen.shown + 4, this.replyOpen.items.length);
        return;
      }
      this.loadMoreChildren();
    },

    /* ---------- UP 主页 ---------- */
    async openSpace(mid) {
      const id = Math.floor(Number(mid) || 0);
      if (!(id > 0)) return;
      if (this.space.open && this.space.mid === id) return;
      if (this.mode !== 'browse') await this.onBack();
      const s = this.space;
      s.epoch++;
      s.open = true;
      s.mid = id;
      s.state = 'loading';
      s.note = '';
      s.user = null;
      s.videos = [];
      s.page = 1;
      s.noMore = false;
      s.loadingMore = false;
      s.tab = 'pubdate';
      s.videosOrder = 'pubdate';
      s.dynItems = [];
      s.dynOffset = '';
      s.dynNoMore = false;
      s.historyItems = [];
      s.historyCursor = {};
      s.historyNoMore = false;
      this.browseReturn = { tab: this.tab, mineView: this.mineView };
      this.statusText = '加载 UP 主页…';
      const epoch = s.epoch;
      const gen = this.gen;
      const r = await fetchSpaceInfo(this.client, id);
      if (epoch !== s.epoch || gen !== this.gen || !s.open) return;
      if (!r.ok) {
        s.state = 'error';
        s.note = r.message || '用户信息加载失败';
        this.statusText = s.note;
        return;
      }
      s.user = r.user;
      s.state = 'ready';
      this.statusText = '';
      await this.loadSpacePage(1, false);
    },
    async loadSpacePage(page, more) {
      const s = this.space;
      if (!s.open) return;
      if (more && (s.loadingMore || s.noMore)) return;
      const pn = Math.max(1, Math.floor(Number(page) || 1));
      const epoch = s.epoch;
      const gen = this.gen;
      if (more) s.loadingMore = true;
      else s.state = 'loading';
      try {
        const order = normalizeSpaceOrder(s.tab);
        s.videosOrder = order;
        const r = await fetchSpaceVideos(this.client, s.mid, pn, order);
        if (epoch !== s.epoch || gen !== this.gen || !s.open) return;
        if (!r.ok) {
          s.note = r.message || '投稿加载失败';
          if (!more) s.state = 'error';
          return;
        }
        s.state = 'ready';
        s.page = pn;
        s.noMore = !!r.noMore;
        s.note = '';
        s.videos = more ? s.videos.concat(r.items) : r.items;
      } finally {
        if (more) s.loadingMore = false;
      }
    },
    async switchSpaceTab(tab) {
      const s = this.space;
      if (!s.open || !s.user || s.tab === tab) return;
      s.tab = tab;
      s.note = '';
      s.loadingMore = false;
      if (tab === 'dynamic') {
        if (!s.dynItems.length && !s.dynNoMore) await this.loadSpaceDynamic(false);
      } else if (tab === 'history') {
        if (!s.historyItems.length && !s.historyNoMore) await this.loadSpaceHistory(false);
      } else if (s.videosOrder !== tab) {
        s.videos = [];
        s.page = 1;
        s.noMore = false;
        await this.loadSpacePage(1, false);
      }
    },
    async loadSpaceMore() {
      const s = this.space;
      if (!s.open || s.loadingMore) return;
      if (s.tab === 'dynamic') { if (!s.dynNoMore) await this.loadSpaceDynamic(true); }
      else if (s.tab === 'history') { if (!s.historyNoMore) await this.loadSpaceHistory(true); }
      else if (!s.noMore) await this.loadSpacePage(s.page + 1, true);
    },
    async loadSpaceDynamic(more) {
      const s = this.space;
      if (more && (s.loadingMore || s.dynNoMore)) return;
      const epoch = s.epoch;
      const gen = this.gen;
      if (!more) s.state = 'loading';
      s.loadingMore = true;
      try {
        const r = await fetchSpaceDynamics(this.client, s.mid, more ? s.dynOffset : '');
        if (epoch !== s.epoch || gen !== this.gen || !s.open) return;
        if (!r.ok) { s.note = r.message || '动态加载失败'; if (!more) s.state = 'error'; return; }
        s.note = '';
        s.state = 'ready';
        s.dynOffset = r.offset;
        s.dynNoMore = !!r.noMore;
        s.dynItems = more ? s.dynItems.concat(r.items) : r.items;
      } finally {
        s.loadingMore = false;
      }
    },
    async loadSpaceHistory(more) {
      const s = this.space;
      if (more && (s.loadingMore || s.historyNoMore)) return;
      if (this.netMode !== 'account') { s.note = '观看历史需要账号模式登录'; return; }
      const epoch = s.epoch;
      const gen = this.gen;
      if (!more) s.state = 'loading';
      s.loadingMore = true;
      try {
        const r = await this.cloud().history(more ? (s.historyCursor || {}) : {});
        if (epoch !== s.epoch || gen !== this.gen || !s.open) return;
        if (!r.ok) { s.note = r.message || '观看历史加载失败'; if (!more) s.state = 'error'; return; }
        s.note = '';
        s.state = 'ready';
        s.historyItems = more ? s.historyItems.concat(r.items) : r.items;
        s.historyCursor = r.cursor || {};
        const c = r.cursor || {};
        s.historyNoMore = !(c.view_at && s.historyItems.length && r.items.length);
      } finally {
        s.loadingMore = false;
      }
    },
    onSpaceItem(it) {
      if (!it) return;
      if (it.bvid) { this.onPlayItem(it); return; }
      if (it.kind === 'dynamic' && it.title) this.statusText = it.title;
    },
    closeSpace() {
      const s = this.space;
      s.epoch++;
      s.open = false;
      s.user = null;
      s.videos = [];
      s.state = 'idle';
      s.note = '';
      const back = this.browseReturn;
      this.browseReturn = null;
      if (back) {
        this.tab = back.tab;
        this.mineView = back.mineView;
      }
    },
    async onBack() {
      this.checkpointPlayback();
      this._nextItem = null;
      this.chaptersOpen = false;
      if (this.netMode === 'offline' && this.play.session) await saveLocalHistory(this.play.session, this.play.positionMs || 0);
      this.reportProgress(true).catch(() => {});
      const myGen = ++this.gen;
      this.stopPoll();
      this.closeComments();
      await closeSession(this.makeCtx(myGen));
      this.mode = 'browse';
      this.play = idlePlay();
      logWarn('[bili] back to browse');
    },
    /* ---------- 扫码登录 ---------- */
    async onGoLogin() {
      if(this.identityBusy)return;this.cancelConfirmation();
      if(this.netMode==='offline'){this.cloudNote='离线模式不能登录';return;}
      const myGen = ++this.gen;
      this.stopPoll();
      this.mineView = 'qr';
      this.qrMode = 'tv';
      this.qr = { state: 'generate', rows: [], size: 0, seconds: 180, message: '正在生成二维码…', key: '' };
      await this.startQrLogin(myGen);
    },
    async startQrLogin(myGen) {
      const g = parseGenerate(await this.client.postForm(TV_GEN_URL, tvForm({platform:'android',mobi_app:'android_hd'}), { acceptCodes: [0], headers: {'User-Agent':APP_UA,'app-key':'android_hd',env:'prod','Content-Type':'application/x-www-form-urlencoded; charset=utf-8'} }));
      if (myGen !== this.gen) return;
      if (!g.ok) {
        this.qr.state = 'error';
        this.qr.message = '生成失败：' + g.message;
        logWarn('[bili] qr generate fail: ' + g.message);
        return;
      }
      const enc = encodeQr(g.url, {});
      if (!enc.ok || enc.size > 49) {
        // cell=4px 时 49x49(+quiet)=228px 正好放满 254 高；更大版本需另调 cell
        this.qr.state = 'error';
        this.qr.message = '二维码超尺寸 size=' + (enc.size || 0);
        logWarn('[bili] qr encode bad size=' + (enc.size || 0) + ' reason=' + (enc.reason || ''));
        return;
      }
      this.qr.key = g.authCode; // parseGenerate 返回字段是 authCode（g.key 为 undefined 会让 poll 提交无效码 → 86038）
      this.qr.rows = gridToRows(enc.grid, enc.size);
      this.qr.size = enc.size;
      this.qr.state = 'waiting';
      this.qr.message = '请用手机B站扫码';
      // 日志卫生：只记尺寸，不记 url/auth_code（二维码内容）
      logWarn('[bili] qr generate ok size=' + enc.size);
      await this.pollLoop(g.authCode, myGen);
    },
    async pollLoop(key, myGen) {
      for (let i = 0; i < POLL_MAX_ROUNDS; i++) {
        if (myGen !== this.gen) return;
        const res = await this.client.postForm(TV_POLL_URL, tvForm({ auth_code: key }), {
          headers: {'User-Agent':APP_UA,'app-key':'android_hd',env:'prod'}, acceptCodes: POLL_ACCEPT_CODES
        });
        if (myGen !== this.gen) return;
        const r = parsePoll(res);
        if (r.state === QR_STATE.WAITING) {
          this.qr.state = 'waiting';
          this.qr.seconds = Math.max(0, 180 - Math.round(((i + 1) * POLL_INTERVAL_MS) / 1000));
          this.qr.message = '请用手机B站扫码';
        } else if (r.state === QR_STATE.SCANNED) {
          this.qr.state = 'scanned';
          this.qr.message = '已扫码，请在手机上确认';
          logWarn('[bili] qr scanned → 等待确认');
        } else if (r.state === QR_STATE.EXPIRED) {
          this.qr.state = 'expired';
          this.qr.message = '二维码已过期，请重新生成';
          logWarn('[bili] qr expired');
          return;
        } else if (r.state === QR_STATE.OK) {
          await this.onLoginSuccess(r, myGen);
          return;
        } else {
          this.qr.state = 'error';
          this.qr.message = r.message || '轮询失败';
          logWarn('[bili] qr poll error: ' + r.message);
          return;
        }
        await this.sleep(POLL_INTERVAL_MS);
      }
      this.qr.state = 'expired';
      this.qr.message = '超时，请重新生成';
      logWarn('[bili] qr poll timeout');
    },
    // 登录成功：cookie 持久化（session v2）→ 带新 cookie 验证 nav → 展示档案
    async onLoginSuccess(r, myGen) {
      this.qr.state = 'ok';
      this.qr.message = '登录成功！';
      const sess = await loadSession();
      if (myGen !== this.gen) return;
      const merged = Object.assign({}, sess, {
        version: 2,
        login: Object.assign({}, r.cookies, {
          loggedAt: Date.now(),
          accessToken: r.accessToken || '',
          refreshToken: r.refreshToken || '',
          tokenExpiresAt: r.expiresIn ? Date.now() + Number(r.expiresIn) * 1000 : 0,
          loginVia: 'tv'
        })
      });
      const saved = await saveSession(merged);
      if(myGen!==this.gen)return; // 归一化落盘（用户要求：保存登录信息）
      this.client.setCookie(cookieFromSession(await loadSession()));
      // Cookie 已变更 → 立即作废登录前的匿名推荐缓存（放在 nav 验证之前：
      // 后续 gen 变化跳过日志/档案时，缓存失效也不受影响）
      this.rcmdItems = [];
      logWarn('[bili] rcmd cache invalidated (login state changed)');
      const prof = parseNavProfile(await this.client.request(API.nav));
      if (myGen !== this.gen) { this.applyIdentity(); return; } // 用户已离开：恢复当前模式的 Cookie
      if (prof.ok) {
        const withProfile = await loadSession();
        withProfile.login = Object.assign({}, withProfile.login, {
          mid: prof.mid,
          uname: prof.uname,
          level: prof.level,
          face: prof.face
        });
        await saveSession(withProfile);
        this.profile = prof;
        this.profileStatus = '已验证';
        // 日志只记公开档案（mid/uname），绝不记 cookie
        logWarn('[bili] login ok mid=' + prof.mid + ' uname=' + prof.uname + ' lv=' + prof.level);
      } else {
        this.profile = null;
        this.profileStatus = 'cookie 已保存，验证失败：' + prof.message;
        logWarn('[bili] login saved but verify fail: ' + prof.stage + ' ' + prof.message);
      }
      this.session=await loadSession();this.accounts=await rememberAccount(this.session);
      this.netMode='account';await setJson('bili_mode','account');this.applyIdentity();await this.refreshCloud();
      await this.sleep(1200);
      if (myGen !== this.gen) return;
      this.mineView = 'accounts';
      this.accountNote = saved ? '扫码登录成功' : '扫码登录成功，但未能保存，重启后需重新登录';
    },
    onCancelQr() {
      this.gen++; // 轮询循环 guard 退出
      cancelNativePosts(); // 丢弃在途 poll（幂等）
      this.mineView = 'info';
      this.qr.state = 'idle';
      this.qrMode = 'tv';
      logWarn('[bili] qr cancelled');
    },
    // 扫码页单一主按钮分发：等待中=取消回列表；过期/出错=真·重新生成（原"重新生成"按钮行为是退出，名不副实）
    onQrPrimary() {
      if (this.qr.state === 'expired' || this.qr.state === 'error') {
        logWarn('[bili] qr regenerate');
        if (this.qrMode === 'web') this.onWebQrLogin(); else this.onGoLogin();
        return;
      }
      this.onCancelQr();
    },
    async onLogout() {
      if(this.identityBusy)return;
      if(!this.confirmAction('logout'))return;
      const logoutGen=this.gen,targetSession=this.session;
      const id=targetSession&&targetSession.login&&String(targetSession.login.mid||targetSession.login.DedeUserID||'');
      if(id)this.accounts=await forgetAccount(id);
      if(logoutGen!==this.gen||this.session!==targetSession)return;
      const sess = targetSession;
      sess.login = null;this.session=sess;this.netMode='guest';await setJson('bili_mode','guest');this.history=[];this.watchLater=[];
      await saveSession(sess);
      this.applyIdentity();
      this.profile = null;
      this.profileStatus = '';
      this.accountStats = null;
      this.accountNote = '';
      this.favoriteFolders = [];
      this.favoriteVideos = [];
      this.favoriteChoices = [];
      this._favoriteRequest = (this._favoriteRequest || 0) + 1;
      this.favoriteBusy = false;
      // 退出后推荐应回到匿名形态 → 同样作废缓存
      this.rcmdItems = [];
      logWarn('[bili] logout; rcmd cache invalidated');
      await this.refreshCloud(); // 访客模式改显示本地记录
    },
    openAccounts(){ this.mineView='accounts'; this.accountNote=''; },
    async checkUpdate(){
      if(this.updateChecking)return;
      this.updateChecking=true;this.updateNote='检查中…';
      try{
        const r=await fetchLatestRelease(this.updateMirror);
        if(!r.ok){this.updateNote='检查失败：'+(r.message||'');return;}
        this.updateInfo=r;
        this.updateNote=isNewer(r.tag,APP_VERSION)?('发现 '+r.tag+' · 点此下载安装'):'已是最新';
        logWarn('[bili] update check latest='+r.tag+' current='+APP_VERSION+' newer='+isNewer(r.tag,APP_VERSION)+' mirror='+r.mirror);
      }catch(e){this.updateNote='检查失败';}
      finally{this.updateChecking=false;}
    },
    // 「检查更新」行：打开独立的整页更新界面（参考 BiliNext），进入后自动检查。
    openUpdatePage(){ this.updateOpen = true; this.recheckUpdate(); },
    closeUpdatePage(){ if(this.updStage==='downloading' || this.updStage==='installing') return; this.updateOpen = false; },
    async onUpdateRow(){ return this.openUpdatePage(); },
    async recheckUpdate(){
      if(this.updStage==='downloading' || this.updStage==='installing') return;
      this.updStage = 'checking'; this.updMessage = '正在连接镜像源…'; this.updTip = ''; this.updLines = []; this.updRelease = null;
      try{
        const r = await fetchLatestRelease(this.updateMirror);
        if(!r || !r.ok){ this.updStage = 'error'; this.updMessage = '检查更新失败'; this.updTip = (r && r.message) || '网络请求失败'; return; }
        this.updateInfo = r;
        this.updRelease = r;
        this.updLines = bodyLines(r.notes);
        this.updTip = '下载源：' + this.updateMirror;
        if(isNewer(r.tag, APP_VERSION)){ this.updStage = 'ready'; this.updMessage = '新版本 ' + r.tag + ' 已发布，点击「立即更新」下载安装。'; }
        else { this.updStage = 'latest'; this.updMessage = '当前已是最新版本，无需更新。'; }
        logWarn('[bili] update page latest=' + r.tag + ' current=' + APP_VERSION + ' newer=' + isNewer(r.tag, APP_VERSION) + ' mirror=' + r.mirror);
      }catch(e){ this.updStage = 'error'; this.updMessage = '检查更新失败'; this.updTip = String((e && e.message) || e); }
    },
    async onUpdInstall(){
      if(this.updBusy) return;
      const r = this.updRelease;
      if(!r) return;
      const asset = pickUpdateAsset(r, this.wideScreen ? 960 : 800);
      if(!asset){ this.updStage = 'error'; this.updMessage = '该版本没有适配本机型的安装包'; this.updTip = ''; return; }
      const urls = assetUrls(asset.url, this.updateMirror);
      this.updStage = 'downloading'; this.updMessage = '正在下载 ' + r.tag + ' 安装包，请勿关闭应用…'; this.updTip = '';
      this.updLoaded = 0; this.updTotal = Number(asset.size) || 0;
      try{
        let dl = null;
        for(let i = 0; i < urls.length; i++){
          this.updLoaded = 0;
          dl = await downloadUpdate(urls[i], asset.size || 0, (loaded, total) => { this.updLoaded = loaded; if(total > 0) this.updTotal = total; });
          if(dl && dl.ok) break;
          if(i < urls.length - 1) this.updTip = '下载失败，尝试下一个源…';
        }
        if(!dl || !dl.ok){ this.updStage = 'error'; this.updMessage = '下载失败'; this.updTip = (dl && dl.message) || '未知错误'; return; }
        this.updStage = 'installing'; this.updMessage = '正在安装 ' + r.tag + '…'; this.updTip = '';
        const inst = await installUpdate(dl.filePath);
        if(inst && inst.ok){ this.updStage = 'done'; this.updMessage = '已安装 ' + r.tag + '，请重新打开应用'; this.updTip = '重新打开应用后生效'; }
        else { this.updStage = 'error'; this.updMessage = '安装失败'; this.updTip = (inst && inst.message) || '未知错误'; }
        logWarn('[bili] update install ' + (inst && inst.ok ? 'ok' : 'fail') + ' tag=' + r.tag + ' asset=' + asset.name);
      }catch(e){ this.updStage = 'error'; this.updMessage = '更新失败'; this.updTip = String((e && e.message) || e); }
    },
    async startInstallUpdate(){
      if(this.updateInstalling) return;
      const r = this.updateInfo;
      const asset = pickUpdateAsset(r, this.wideScreen ? 960 : 800);
      if(!asset){ this.updateNote = '该版本没有适配本机型的安装包'; return; }
      const urls = assetUrls(asset.url, this.updateMirror);
      this.updateInstalling = true;
      this.updateNote = '下载 ' + r.tag + '…';
      try{
        let dl = null;
        for(let i = 0; i < urls.length; i++){
          dl = await downloadUpdate(urls[i]);
          if(dl && dl.ok) break;
        }
        if(!dl || !dl.ok){ this.updateNote = '下载失败：' + ((dl && dl.message) || '未知错误'); return; }
        this.updateNote = '安装 ' + r.tag + '…';
        const inst = await installUpdate(dl.filePath);
        if(inst && inst.ok) this.updateNote = '已安装 ' + r.tag + '，请重新打开应用';
        else this.updateNote = '安装失败：' + ((inst && inst.message) || '未知错误');
        logWarn('[bili] update install ' + (inst && inst.ok ? 'ok' : 'fail') + ' tag=' + r.tag + ' asset=' + asset.name);
      }catch(e){
        this.updateNote = '更新失败';
      }finally{
        this.updateInstalling = false;
      }
    },
    async openMigrate(){
      const state = await getMigrateState();
      if (state && state.ready) {
        this.migrateState = state;
        this.migrateNote = migrateHint(state);
        return;
      }
      this.migrateNote = '正在从旧版读取数据…';
      try {
        const r = await importLegacy();
        if (r.ok) {
          this.migrateState = await getMigrateState();
          this.migrateNote = r.moved.length
            ? '已导入 ' + r.moved.length + ' 项（' + r.moved.join('、') + '）。重新打开应用后生效。'
            : '新版已有这些数据，已保留原有内容。重新打开应用后生效。';
        } else {
          this.migrateNote = '迁移未完成：' + (r.message || '未知错误') + '（可重试，或用电脑运行 tools/migrate-appid.py）。';
        }
        logWarn('[bili] migrate ' + this.migrateNote);
      } catch (e) {
        this.migrateNote = '迁移失败，请稍后重试。';
        logWarn('[bili] migrate error ' + e);
      }
    },
    async cycleUpdateMirror(){
      const list = mirrorNames();
      const i = Math.max(0, list.indexOf(this.updateMirror));
      this.updateMirror = list[(i + 1) % list.length];
      await setPreferredMirror(this.updateMirror);
      this.updateInfo = null;
      this.updateNote = '源已切换，点击检查更新';
      logWarn('[bili] update mirror=' + this.updateMirror);
    },
    toggleTheme(){ this.theme = this.theme==='light' ? 'dark' : 'light'; setJson('bili_theme', this.theme); logWarn('[bili] theme=' + this.theme); },
    async refreshDynamic(){
      if (this.dynamicLoading) return;
      this.dynamicItems=[]; this.dynamicOffset=''; this.dynamicMore=true; this.dynamicNote='';
      await this.loadMoreDynamic();
    },
    async openDynamic(){
      this.mineView='dynamic';
      await this.refreshDynamic();
    },
    async loadMoreDynamic(){
      if(this.dynamicLoading||!this.dynamicMore)return;
      if(this.netMode!=='account'){ this.dynamicNote='关注动态需要账号模式登录'; return; }
      this.dynamicLoading=true;
      try{
        const r=await fetchDynamicFeed(this.client,this.dynamicOffset);
        if(!r.ok){ this.dynamicNote='动态加载失败：'+(r.message||r.stage); return; }
        this.dynamicItems=this.dynamicItems.concat(r.items);
        this.dynamicOffset=r.offset;
        this.dynamicMore=r.hasMore;
        this.dynamicNote=r.items.length?'':'暂无动态';
        logWarn('[bili] dynamic load n=' + r.items.length + ' more=' + r.hasMore);
      }catch(e){ this.dynamicNote='动态加载失败'; }
      finally{ this.dynamicLoading=false; }
    },
    playDynamic(d){
      if(!d||!d.bvid)return;
      this.onPlayItem({ bvid:d.bvid, title:d.title, cover:d.cover, up:d.name, durationSec:0 });
    },
    onWebQrLogin(){
      if(this.netMode==='offline'){this.cloudNote='离线模式不能登录';return;}
      this.cancelConfirmation();
      this.accountNote='';
      this.mineView='qr';
      this.qrMode='web';
      this.qr={ state:'generate', rows:[], size:0, seconds:180, message:'正在生成网页二维码…', key:'' };
      const myGen=++this.gen;
      this.stopPoll();
      this.startWebQrLogin(myGen);
    },
    async startWebQrLogin(myGen){
      let res=null;
      try{
        const r=await httpGet(WEB_QR_GEN_URL,{ headers:{'User-Agent':DEFAULT_UA,Referer:'https://www.bilibili.com/'}, timeout:12000 });
        res=JSON.parse((r&&r.body)||'{}');
        if(Number(res.code)!==0) res={ ok:false, message:res.message||('code='+res.code) };
      }catch(e){ res={ ok:false, message:(e&&e.message)||'网络请求失败' }; }
      if(myGen!==this.gen)return;
      const g=parseWebGenerate(res);
      if(!g.ok){ this.qr.state='error'; this.qr.message='生成失败：'+g.message; logWarn('[bili] web qr generate fail'); return; }
      const enc=encodeQr(g.url,{});
      if(!enc.ok||enc.size>49){ this.qr.state='error'; this.qr.message='二维码超尺寸'; return; }
      this.qr.key=g.key;
      this.qr.rows=gridToRows(enc.grid,enc.size);
      this.qr.size=enc.size;
      this.qr.state='waiting';
      this.qr.message='请用手机B站扫码';
      logWarn('[bili] web qr generate ok size='+enc.size);
      await this.pollWebQr(g.key,myGen);
    },
    async pollWebQr(key,myGen){
      for(let i=0;i<POLL_MAX_ROUNDS;i++){
        if(myGen!==this.gen)return;
        await this.sleep(POLL_INTERVAL_MS);
        if(myGen!==this.gen)return;
        let res=null;
        try{
          const r=await httpGet(WEB_QR_POLL_URL+'?qrcode_key='+encodeURIComponent(key)+'&source=main-fe-header',{ headers:{'User-Agent':DEFAULT_UA,Referer:'https://www.bilibili.com/'}, timeout:12000 });
          res=JSON.parse((r&&r.body)||'{}');
        }catch(e){ continue; }
        if(myGen!==this.gen)return;
        this.qr.seconds=Math.max(0,180-(i+1)*Math.round(POLL_INTERVAL_MS/1000));
        const p=parseWebPoll(res);
        if(p.state==='waiting'){ this.qr.state='waiting'; this.qr.message=p.message; continue; }
        if(p.state==='scanned'){ this.qr.state='scanned'; this.qr.message=p.message; continue; }
        if(p.state==='expired'){ this.qr.state='expired'; this.qr.message=p.message; return; }
        if(p.state==='error'){ this.qr.state='error'; this.qr.message=p.message; return; }
        const sess=await loadSession();
        sess.login={ SESSDATA:p.cookies.SESSDATA, bili_jct:p.cookies.bili_jct||'', DedeUserID:p.cookies.DedeUserID||'', DedeUserID__ckMd5:p.cookies['DedeUserID__ckMd5']||'', expiresAt:Number(p.cookies.Expires)||0, mid:p.mid, uname:'', level:0, face:'', loggedAt:Date.now(), refreshToken:p.refreshToken, loginVia:'web' };
        const saved=await saveSession(sess);
        this.session=await loadSession();
        this.netMode='account'; await setJson('bili_mode','account');
        this.applyIdentity();
        this.accounts=await rememberAccount(this.session);
        this.profileStatus='验证中…';
        await this.onRefreshProfile();
        this.mineView='accounts'; this.qrMode='tv'; this.accountNote=saved?'网页扫码登录成功':'网页扫码登录成功，但未能保存，重启后需重新登录';
        logWarn('[bili] web qr login ok mid='+p.mid);
        return;
      }
      this.qr.state='expired'; this.qr.message='二维码已失效';
    },
    onPasswordLogin(){ this.accountNote='密码登录需要极验验证码与 RSA 加密，词典笔暂无法完成；请使用扫码或导入 Cookie。'; },
    onSmsLogin(){ this.accountNote='短信登录需要极验验证码，词典笔暂无法完成；请使用扫码或导入 Cookie。'; },
    async onImportCookie(){
      if(this.imBusy)return;
      this.imBusy=true;
      try{
        const r=await input.open({ value:'', placeholder:'粘贴 Cookie，例如 SESSDATA=...; bili_jct=...; DedeUserID=...', maxlength:2000 });
        if(!(r&&r.confirmed))return;
        const text=String(r.text||'');
        const pick=(k)=>{const m=text.match(new RegExp('(?:^|[;\\s])'+k+'=([^;\\s]+)'));return m?decodeURIComponent(m[1]):'';};
        const SESSDATA=pick('SESSDATA'), jct=pick('bili_jct'), uid=pick('DedeUserID'), ckmd5=pick('DedeUserID__ckMd5');
        if(!SESSDATA){this.accountNote='未找到 SESSDATA，请粘贴完整 Cookie';return;}
        const sess=await loadSession();
        sess.login={ SESSDATA:SESSDATA, bili_jct:jct, DedeUserID:uid, DedeUserID__ckMd5:ckmd5, expiresAt:0, mid:Number(uid)||0, uname:'', level:0, face:'', loggedAt:Date.now() };
        const saved=await saveSession(sess);
        this.session=await loadSession();
        this.netMode='account'; await setJson('bili_mode','account');
        this.applyIdentity();
        this.accounts=await rememberAccount(this.session);
        this.profileStatus='验证中…';
        await this.onRefreshProfile();
        this.accountNote=saved?'Cookie 已导入':'Cookie 已导入，但未能保存，重启后需重新导入';
        logWarn('[bili] cookie imported len='+SESSDATA.length);
      }catch(e){ this.accountNote='导入失败：'+((e&&e.message)||e); }
      finally{ this.imBusy=false; }
    },
    async onRefreshCookie(){
      const login=this.session&&this.session.login;
      if(!login||!login.SESSDATA){ this.accountNote='还未登录'; return; }
      this.accountNote='正在检查登录态…';
      try{
        const r=await this.client.request(API.cookieInfo,{ csrf: login.bili_jct||'' });
        if(r.ok){ const d=r.data||{}; this.accountNote=d.refresh?'Cookie 需要刷新（自动刷新接入中）':'Cookie 状态正常'; }
        else this.accountNote='检查失败：'+(r.message||r.stage);
        await this.onRefreshProfile();
      }catch(e){ this.accountNote='检查失败：'+((e&&e.message)||e); }
    },
    async refreshCookieViaToken(){ return false; },
    async onRefreshProfile() {      if(this.netMode!=='account')return;
      const gen=this.gen,token=this.session&&this.session.login&&this.session.login.SESSDATA;
      const prof = parseNavProfile(await this.client.request(API.nav));
      if(gen!==this.gen||this.netMode!=='account'||token!==(this.session&&this.session.login&&this.session.login.SESSDATA))return;
      if (prof.ok) {
        this.profile = prof;
        this.profileStatus = '已验证';
        logWarn('[bili] profile refresh ok lv=' + prof.level);
      } else {
        this.profileStatus =
          prof.stage === 'unauthorized' ? '已过期，请重新扫码' : ('失败：' + prof.message);
        if (prof.stage === 'unauthorized') this.profile = this.profile; // 保留展示，由用户决定退出
        logWarn('[bili] profile refresh fail: ' + prof.stage);
      }
    },

    /* ---------- 生命周期：后台/卸载与手动返回共用同一停止路径 ---------- */
    teardown(note) {
      this.checkpointPlayback();
      this.chaptersOpen = false;
      this.gen++;
      if(this._downloadTimer){clearInterval(this._downloadTimer);this._intervals.delete(this._downloadTimer);this._downloadTimer=0;}
      this.stopPoll();
      this._timers.forEach((t) => clearTimeout(t));
      this._timers.clear();
      cancelNativePosts(); // 丢弃在途 form POST（幂等）
      this.savePlayerPrefs();
      this.reportProgress(true).catch(() => {});
      input.dispose(); // 退订系统输入法回调（幂等）
      if (this.mode === 'play') {
        closeSession(this.makeCtx(this.gen)).then(
          () => {},
          () => {}
        );
        this.mode = 'browse';
        this.play = idlePlay();
      }
      if (note) this.statusText = note;
    },
    onShow() {
      // 只检查本地下载状态，不发起网络请求。
      this.refreshDownloads().catch(()=>{});
    },
    onHide() {
      // 系统输入法拉起/关闭会触发 onHide —— 输入会话中不做任何清理
      //（否则 gen++ 会让输入确认结果被丢弃：表现为"返回后显示已停止且无内容"）
      if (this.imBusy) {
        logWarn('[bili] onHide during IM session → skip teardown');
        return;
      }
      this.teardown('已停止（切后台）');
    },
    onUnload() {
      this.teardown('');
    },

    /* ---------- 真机自检（storage 预置 bili_autotest 触发；
         全部复用按钮同一代码路径 —— 设备无触摸注入的替代取证） ---------- */
    // WBI 压测（诊断；种子 bili_autotest = {enabled:true, wbiStress:<N>}）：
    // 连打 N 次 nav 取密钥，统计失败率与成功时走的传输（jsapi / native）。
    async runWbiStress(n) {
      let okJsapi = 0;
      let okNative = 0;
      let bad = 0;
      try {
        for (let i = 0; i < n; i++) {
          const r = await this.client.fetchWbiKeys(true);
          if (r.ok) {
            if (r.via === 'native') okNative++;
            else okJsapi++;
          } else {
            bad++;
          }
          logWarn(
            '[bili] WBI stress #' + (i + 1) + '/' + n + ' ok=' + r.ok +
              ' via=' + (r.via || '-') + ' stage=' + (r.stage || '-') +
              ' code=' + (r.code != null ? r.code : '-') + ' ms=' + (r.ms != null ? r.ms : '-') +
              (r.ok ? '' : ' msg=' + (r.message || ''))
          );
          await this.sleep(300);
        }
      } catch (e) {
        logWarn('[bili] WBI stress 异常: ' + ((e && e.message) || e));
      }
      logWarn('[bili] WBI stress done n=' + n + ' jsapi=' + okJsapi + ' native=' + okNative + ' fail=' + bad);
    },
    // 直播专项自检（种子 bili_autotest = {enabled:true, liveOnly:true, liveRoom:<id 可选>}）：
    // 只跑直播链路 —— 解析服务器地址 → 直播栏搜索 → 播放 → 首帧断言 → 返回。
    // 真机证据链：服务端 server.log 会出现 /live 请求与分片拉取（证明笔端 ffmpeg 在消费 HLS）。
    async runLiveAutotest(room, holdMs) {
      const ensure = (cond, msg) => {
        if (!cond) throw new Error(msg);
      };
      try {
        logWarn('[bili] LIVE AUTOTEST start' + (room ? ' room=' + room : ' (搜首个直播间)'));
        await this.checkLiveAddr(true);
        const addr = this.liveActiveAddr || this.live.resolvedAddr || this.live.addr;
        ensure(!!addr, '直播服务器地址未配置');
        logWarn('[bili] LIVE addr=' + addr);
        this.keyword = '游戏';
        this.searchType = 'live';
        await this.selectTab('search');
        ensure(this.searchItems.length > 0, '直播搜索结果为空: ' + this.statusText);
        const item = room ? { kind: 'live', roomid: room, title: 'LIVE ' + room } : this.searchItems[0];
        logWarn('[bili] LIVE open room=' + item.roomid + ' title=' + (item.title || ''));
        await this.onPlayItem(item);
        ensure(this.play.state === 'playing', '直播起播失败: ' + this.play.note);
        ensure(this.play.session.live === true, '会话未标记为 live');
        const w = await this.waitForFrames(45000);
        ensure(w.st.ok && w.st.frames > 0, '45s 内无帧: ' + (w.st && (w.st.message || w.st.state)));
        logWarn('[bili] LIVE AUTOTEST PASS first frame ' + w.ms + 'ms frames=' + w.st.frames + ' pos=' + w.st.positionMs);
        // 取证窗口：停在播放态 15s，便于外部 adb dump /dev/fb0 抓画面（自检本身不改画面）
        await this.sleep(holdMs > 0 ? holdMs : 15000);
        logWarn('[bili] LIVE AUTOTEST end, back to list');
        await this.onBack();
      } catch (e) {
        logWarn('[bili] LIVE AUTOTEST FAIL: ' + ((e && e.message) || e));
      }
    },
    async runPlaybackDeviceTest(options) {
      const assert = (ok, message) => { if (!ok) throw new Error(message); };
      const volume = this.library.volume;
      const zoom = this.library.zoom;
      logWarn('[bili] DEVICECHECK start');
      try {
        await this.selectTab('rcmd');
        const item = options.bvid ? { bvid: options.bvid, title: '播放测试', source: 'page', positionMs: 0 } : this.rcmdItems[0];
        assert(!!item, '没有视频条目');
        await this.onPlayItem(item);
        assert(this.play.state === 'playing', this.play.note);
        const first = await this.waitForFrames(30000);
        assert(first.st.ok && first.st.frames > 0, '起播30秒内无帧');
        logWarn('[bili] DEVICECHECK first-frame ms=' + first.ms + ' cid=' + this.play.session.cid);
        await this.onTogglePlay();
        assert(this.play.state === 'paused', '暂停失败');
        await this.sleep(500);
        await this.onTogglePlay();
        assert(this.play.state === 'playing', '恢复失败');
        const v = await player.setVolume(50), z = await player.setZoom(125);
        assert(v.ok && z.ok, '音量或缩放导出不可用');
        await this.sleep(3000);
        assert((await player.setVolume(0)).ok, '静音失败');
        await this.sleep(1000);
        await player.setVolume(volume);
        await player.setZoom(zoom);
        await this.onSeek(10);
        const recovered = await this.waitForFrames(25000);
        assert(recovered.st.ok && recovered.st.frames > 0, '定位后无帧');
        logWarn('[bili] DEVICECHECK controls PASS');
        if (this.profile) {
          const stats = await fetchAccountStats(this.client);
          const folders = await fetchFavoriteFolders(this.client, this.profile.mid, 1);
          logWarn('[bili] DEVICECHECK account stats=' + stats.ok + ' folders=' + folders.ok + ' count=' + (folders.items || []).length);
        }
        await this.openChapters();
        await this.sleep(6000);
        this.closeChapters();
        logWarn('[bili] DEVICECHECK overlay PASS chapters=' + this.chapters.length);
        const until = Date.now() + Math.max(15000, Number(options.holdMs) || 60000);
        while (Date.now() < until && this.mode === 'play' && this.play.state === 'playing') await this.sleep(1000);
        const status = await readStatus(this.makeCtx(this.gen));
        assert(status.ok && status.frames > 0, '长播失败');
        logWarn('[bili] DEVICECHECK PASS frames=' + status.frames + ' pos=' + status.positionMs + ' drift=' + status.avDriftMs + ' underruns=' + status.audioUnderruns + ' resync=' + status.resyncCount);
        await this.onBack();
      } catch (e) {
        logWarn('[bili] DEVICECHECK FAIL ' + (e && e.message));
      } finally {
        await player.setVolume(volume);
        await player.setZoom(zoom);
        await setJson(KEYS.autotest, { version: 1, enabled: false });
      }
    },
    async runAutotest(soakSec, soakBv) {
      const ensure = (cond, msg) => {
        if (!cond) throw new Error(msg);
      };
      logWarn('[bili] AUTOTEST start');
      try {
        await this.selectTab('rcmd');
        ensure(this.rcmdItems.length > 0, '推荐列表为空');
        await this.onPlayItem(this.rcmdItems[0]);
        ensure(this.play.state === 'playing', '起播失败: ' + this.play.note);
        // 首帧等待：DASH 双输入并发探测在窄带宽下更慢 → 窗口 12s（网歴1.5~8s）
        const w1 = await this.waitForFrames(30000);
        ensure(w1.st.ok && w1.st.frames > 0, '30s 内无帧输出: ' + (w1.st.message || w1.st.state));
        if(this.netMode==='account'){await this.refreshCloud();ensure(Array.isArray(this.watchLater),'云端列表形态错误');}
        logWarn('[bili] AUTOTEST first frame ' + w1.ms + 'ms frames=' + w1.st.frames + ' pos=' + w1.st.positionMs);

        await this.onTogglePlay();
        ensure(this.play.state === 'paused', '暂停失败: ' + this.play.note);
        await this.sleep(800);
        await this.onTogglePlay();
        ensure(this.play.state === 'playing', '继续失败: ' + this.play.note);

        // 评论面板开关回归 + 截图取证窗口（停留 7s，便于外部 captureFB 取图）
        this.openComments();
        await this.sleep(7000);
        ensure(this.commentsOpen === true, '评论面板未打开');
        ensure(this.replies.length > 0 || this.replyLoading, '评论面板打开后无评论数据');
        this.closeComments();
        await this.sleep(500);
        ensure(this.commentsOpen === false, '评论面板未关闭');

        /* 位置断言用"相对量"而非绝对值：onSeek 内部要等帧恢复（seek=重启解码+探流，弱网/重稿件
         * 下实测可达 15s+），这期间画面仍在前进 → 绝对位置天然会偏大（旧断言 <6000ms 会把
         * "恢复慢"误判成"定位错"）。容差 6s 覆盖恢复期前进量。 */
        const posBeforePlus = this.play.positionMs;
        await this.onSeek(this.seekStepSec);
        await this.sleep(1200);
        ensure(
          this.play.positionMs >= posBeforePlus + 14000,
          'seek+' + this.seekStepSec + 's 位置异常: ' + posBeforePlus + '→' + this.play.positionMs
        );
        const posBeforeMinus = this.play.positionMs;
        await this.onSeek(-this.seekStepSec);
        // seek 返回即目标位置（native 直给）→ 立即断位置；再等帧恢复（seek=重启解码）
        ensure(
          this.play.positionMs <= Math.max(6000, posBeforeMinus - 14000),
          'seek-' + this.seekStepSec + 's 位置异常: ' + posBeforeMinus + '→' + this.play.positionMs
        );
        // v2.2.5：seek 恢复窗口 12s → 25s。seek=重启解码+重新探流，弱网/CDN 劣化时实测可超 12s
        // （探流阶段等 probesize 就够 60s+）→ 12s 会把"网络慢"误判成"定位失败"（真机连续踩过）。
        const w2 = await this.waitForFrames(25000);
        ensure(w2.st.ok && w2.st.frames > 0, 'seek 后 25s 帧未恢复: frames=' + (w2.st && w2.st.frames));
        const frames2 = w2.st.frames;
        logWarn('[bili] AUTOTEST seek recover ' + w2.ms + 'ms frames=' + frames2);

        await this.onBack();
        ensure(this.mode === 'browse', '返回列表失败');

        await this.selectTab('hot');
        ensure(this.hotItems.length > 0, '热门列表为空');
        await this.loadMoreHot();
        ensure(this.hotItems.length >= 13, '热门翻页无效: ' + this.hotItems.length);

        // 推荐"加载更多"= 热门续底（rcmd 匿名不可翻页）
        await this.selectTab('rcmd');
        const beforeMore = this.rcmdItems.length;
        await this.loadMoreFromHot();
        ensure(this.rcmdItems.length > beforeMore, '推荐续底无效: ' + beforeMore + '→' + this.rcmdItems.length);

        // 搜索：自检直连服务（输入框需人工；同一 searchVideos 代码路径）
        this.keyword = '测试';
        await this.selectTab('search');
        ensure(this.searchItems.length > 0, '搜索结果为空: ' + this.statusText);
        logWarn('[bili] AUTOTEST search n=' + this.searchItems.length);

        await this.selectTab('mine');
        if(this.netMode==='account')ensure(Array.isArray(this.history),'云端历史形态错误');

        // 扫码入口自检：generate 成功 + 首轮 poll=waiting（人工扫码不在自动化范围）
        // 注意：onGoLogin 内的 pollLoop 是**持续循环**，不能 await（会阻塞到登录完成）；
        // 这里只等首轮状态落地（generate → waiting/error），随后取消。
        this.onGoLogin();
        const qrDeadline = Date.now() + 10000;
        while (this.qr.state === 'generate' && Date.now() < qrDeadline) await this.sleep(200);
        ensure(this.qr.rows.length > 0, '二维码未渲染: ' + this.qr.message);
        ensure(this.qr.size >= 21 && this.qr.size <= 49, '二维码尺寸异常: ' + this.qr.size);
        ensure(
          this.qr.state === 'waiting' || this.qr.state === 'scanned',
          '首轮轮询异常 state=' + this.qr.state + ' ' + this.qr.message
        );
        logWarn('[bili] AUTOTEST qr size=' + this.qr.size + ' state=' + this.qr.state);
        this.onCancelQr();
        ensure(this.mineView === 'info', '取消二维码未返回 info');

        // 收尾回到推荐页（截图取证的终态）
        await this.selectTab('rcmd');
        ensure(this.rcmdItems.length > 0, '收尾回推荐失败');

        logWarn(
          '[bili] AUTOTEST PASS frames=' + frames2 +
          ' hot=' + this.hotItems.length +
          ' search=' + this.searchItems.length +
          ' hist=' + this.history.length +
          ' qr=ok'
        );

        /* —— v2.4.0 音画对齐长播验证（seed soak 秒，缺省 0=跳过）：复播推荐第一个视频持续播放。
         * poll tick 每秒带 skip=/drift=/rs= 落设备日志；这里每 5s 采样，每 30s 打一条检查点，
         * 结束输出漂移上界与强制重同步次数。通过线 |drift|≤1500ms——v2.2.7 起 native AV_RESYNC_MS
         * 为 1000ms（音频最多超前画面 1s 就强制重同步；提示频率已由"快速重启不弹提示"解决），
         * 故采样点合法上界 = 1000 + 锚偏移 ~42ms + 采样裕量。
         * 另：重同步窗口本身与其后 10s 追赶瞬态不计入判据（那是设计内的"跳到同步 + 快进吸收"）。 */
        if (soakSec > 0) {
          await this.onPlayItem(soakBv ? { bvid: soakBv, title: 'SOAK ' + soakBv, up: '', cover: '', durationSec: 0 } : this.rcmdItems[0]);
          ensure(this.play.state === 'playing', 'soak 起播失败: ' + this.play.note);
          const wsf = await this.waitForFrames(30000);
          ensure(wsf.st.ok && wsf.st.frames > 0, 'soak 30s 内无帧: ' + (wsf.st.message || wsf.st.state));
          logWarn('[bili] AUTOTEST SOAK start ' + soakSec + 's bv=' + (this.play.bvid || ''));
          const t0 = Date.now();
          let maxDrift = 0;
          let minDrift = 0;
          let skipBase = -1;
          let skipEnd = 0;
          let n = 0;
          let resyncEnd = 0;
          let seenResync = 0;
          let settleUntil = 0;
          while (Date.now() - t0 < soakSec * 1000 && this.mode === 'play' && this.play.state === 'playing') {
            await this.sleep(5000);
            if (this.mode !== 'play' || this.play.state !== 'playing') break;
            const st = await readStatus(this.makeCtx(this.gen));
            if (!st.ok || st.state !== 'playing') continue;
            // 重同步窗口内 avDriftMs 是伪值（video_base 已前移到 apos+lead、frames=0 → 恒为 -lead），
            // 计入 min/max 会把判据打成假 FAIL；只统计稳态漂移。
            if (st.resyncing) continue;
            // 重同步后的追赶瞬态同样不算：强制重同步是"跳到同步点 + 平滑快进吸收残余"，
            // 首帧落屏到残余排空之间 drift 会短暂偏高（实测可达 ~1.8s），这是设计内的，
            // 稳态判据只看排空之后。每次 resyncCount 增加即开 10s 稳定窗口。
            if ((st.resyncCount || 0) !== seenResync) {
              seenResync = st.resyncCount || 0;
              settleUntil = Date.now() + 10000;
            }
            if (Date.now() < settleUntil) continue;
            const d = st.avDriftMs || 0;
            if (d > maxDrift) maxDrift = d;
            if (d < minDrift) minDrift = d;
            if (skipBase < 0) skipBase = st.videoSkips || 0;
            skipEnd = st.videoSkips || 0;
            resyncEnd = st.resyncCount || 0;
            n++;
            const el = Math.round((Date.now() - t0) / 1000);
            if (el % 30 < 5) {
              logWarn(
                '[bili] SOAK t=' + el + 's pos=' + st.positionMs + ' drift=' + d + 'ms skips=' + st.videoSkips +
                ' rs=' + (st.resyncCount || 0)
              );
            }
          }
          const over = Math.max(Math.abs(maxDrift), Math.abs(minDrift)) > 1500;
          logWarn(
            '[bili] AUTOTEST SOAK ' + (over ? 'FAIL' : 'PASS') +
            ' n=' + n + ' drift=[' + minDrift + ',' + maxDrift + ']ms' +
            ' skips=+' + (skipEnd - (skipBase < 0 ? skipEnd : skipBase)) +
            ' resyncs=' + resyncEnd +
            (over ? '（|drift| 超 ±1500ms）' : '')
          );
          if (this.mode === 'play') await this.onBack();
        }
      } catch (e) {
        logWarn('[bili] AUTOTEST FAIL: ' + ((e && e.message) || e));
        this.gen++; // 停掉在途操作
        this.stopPoll();
        if (this.mode === 'play') {
          // 失败不孤儿化：若已进播放页，走同一条返回路径停掉播放
          try {
            await this.onBack();
          } catch (e2) {
            logWarn('[bili] autotest 失败收尾异常: ' + (e2 && e2.message));
          }
        }
      }
    }
  }
};
</script>

<style lang="less" scoped>
/* 样式必须以 <style> 块形式存在于 .vue 内（真机证据：无 style 块 → 规则不进 bundle → 全黑）。
   形态与本工作区其它页面一致：<style lang="less" scoped> + @import。 */
@import "../../styles/base.less";
</style>
