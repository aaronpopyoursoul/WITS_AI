<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { usePipelineStore } from '@/stores/pipeline-store'

/**
 * WITS 研發交付平台主框架 (App.vue)
 *
 * Linear / Vercel 精密工程深色風格導覽與頂部狀態列，
 * 支援 1440px 桌面工作區與 375px 行動裝置 RWD。
 */
const store = usePipelineStore()
const route = useRoute()
const router = useRouter()

const isMobileMenuOpen = ref(false)

interface NavItem {
  id: string
  path: string
  matchPaths?: string[]
  label: string
  badge?: string
}

interface NavGroup {
  category: string
  items: NavItem[]
}

const navGroups = computed<NavGroup[]>(() => {
  const waitingGatesCount = store.tickets.filter((t) =>
    t.currentStage.startsWith('GATE_')
  ).length
  return [
    {
      category: '交付作業',
      items: [
        {
          id: 'board',
          path: '/',
          matchPaths: ['/', '/board'],
          label: '變更工單看板',
          badge: `${store.tickets.length}`,
        },
        {
          id: 'stations',
          path: '/stations',
          label: '站點作業與簽核',
          badge: waitingGatesCount > 0 ? `${waitingGatesCount} 待簽` : undefined,
        },
        {
          id: 'live-demo',
          path: '/live-demo',
          matchPaths: ['/live-demo', '/policy-clauses'],
          label: '業務系統展示 (DEMO)',
          badge: 'INS02010',
        },
      ],
    },
    {
      category: '規格與標準',
      items: [
        {
          id: 'specs',
          path: '/system-specs',
          label: '系統規格與字典',
        },
        {
          id: 'rules',
          path: '/dev-test-rules',
          label: '工程與測試規範',
        },
      ],
    },
    {
      category: '數據與 AI 協作',
      items: [
        {
          id: 'overview',
          path: '/overview',
          label: '交付架構全景圖',
        },
        {
          id: 'analytics',
          path: '/analytics',
          label: '交付效能與稽核',
        },
        {
          id: 'ai-workspace',
          path: '/ai-workspace',
          label: 'AI 規格協作中心',
        },
      ],
    },
  ]
})

function isItemActive(item: NavItem): boolean {
  if (item.matchPaths) {
    return item.matchPaths.includes(route.path)
  }
  return route.path === item.path
}

function navigateTo(path: string) {
  router.push(path)
  isMobileMenuOpen.value = false
}

onMounted(async () => {
  await Promise.all([store.fetchPipelineState(), store.fetchWorkspaceTree()])
})
</script>

<template>
  <div class="app-shell control-room-bg">
    <!-- 行動裝置遮罩 -->
    <div
      v-if="isMobileMenuOpen"
      class="mobile-backdrop"
      @click="isMobileMenuOpen = false"
    />

    <!-- 左側功能分類導覽欄 (Sidebar) -->
    <aside
      class="app-sidebar"
      :class="{ 'mobile-open': isMobileMenuOpen }"
      data-testid="app-sidebar"
    >
      <div class="sidebar-brand">
        <div class="brand-mark mono-num">W</div>
        <div class="brand-text">
          <h1 class="brand-title">WITS 研發交付平台</h1>
          <span class="brand-sub">OpenSpec Delivery</span>
        </div>
      </div>

      <!-- 導覽選單群組（已移除 01~07 圖示與當前產線工單區塊） -->
      <nav class="sidebar-nav">
        <div
          v-for="group in navGroups"
          :key="group.category"
          class="nav-group"
        >
          <div class="nav-group-header">{{ group.category }}</div>
          <button
            v-for="item in group.items"
            :key="item.path"
            type="button"
            class="nav-item"
            :class="{ active: isItemActive(item) }"
            :data-testid="`nav-item-${item.id}`"
            @click="navigateTo(item.path)"
          >
            <span class="nav-label">{{ item.label }}</span>
            <span
              v-if="item.badge"
              class="nav-badge mono-num"
              :class="
                item.badge.includes('待簽')
                  ? 'cr-badge-amber'
                  : 'cr-badge-sky'
              "
            >
              {{ item.badge }}
            </span>
          </button>
        </div>
      </nav>

      <!-- 底部操作角色 -->
      <div class="sidebar-footer">
        <div class="operator-card">
          <div class="operator-avatar mono-num">PM</div>
          <div class="operator-info">
            <div class="operator-name">PM Aaron</div>
            <div class="operator-role">Release Manager</div>
          </div>
        </div>
      </div>
    </aside>

    <!-- 右側主內容工作區 -->
    <div class="app-main">
      <!-- 頂部狀態列 -->
      <header class="app-topbar">
        <div class="topbar-left">
          <button
            type="button"
            class="mobile-menu-btn cr-btn"
            data-testid="mobile-menu-toggle"
            aria-label="切換側邊導覽欄"
            @click="isMobileMenuOpen = !isMobileMenuOpen"
          >
            選單
          </button>
          <div class="route-breadcrumb">
            <h2 class="topbar-title">{{ route.meta.title }}</h2>
          </div>
        </div>

        <div class="topbar-right">
          <div
            v-if="store.lastSyncInfo"
            class="sync-telemetry"
            data-testid="disk-sync-telemetry"
          >
            <span class="sync-dot" />
            <span class="sync-label">{{ store.lastSyncInfo.actionLabel }}</span>
            <span class="sync-time mono-num">{{ store.lastSyncInfo.timestamp }}</span>
          </div>

          <div class="operator-pill" data-testid="operator-badge">
            <span class="op-name">PM Aaron</span>
          </div>
        </div>
      </header>

      <!-- 全域錯誤提示橫幅 -->
      <div v-if="store.errorBanner" class="error-banner">
        <span>[錯誤] {{ store.errorBanner }}</span>
        <button type="button" class="cr-btn" @click="store.errorBanner = ''">
          關閉
        </button>
      </div>

      <!-- 動態路由視圖 -->
      <main class="app-content">
        <router-view />
      </main>
    </div>
  </div>
</template>

<style scoped>
.app-shell {
  display: flex;
  height: 100vh;
  max-height: 100vh;
  width: 100%;
  overflow: hidden;
}

.app-sidebar {
  width: 224px;
  flex-shrink: 0;
  background: #0c0c0f;
  border-right: 1px solid var(--border-subtle);
  display: flex;
  flex-direction: column;
  position: sticky;
  top: 0;
  height: 100vh;
  z-index: 40;
}

.sidebar-brand {
  padding: 14px 16px;
  border-bottom: 1px solid var(--border-subtle);
  display: flex;
  align-items: center;
  gap: 10px;
}

.brand-mark {
  width: 26px;
  height: 26px;
  border-radius: 6px;
  background: #f4f4f5;
  color: #09090b;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  font-weight: 800;
  flex-shrink: 0;
}

.brand-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.brand-title {
  margin: 0;
  font-size: 13.5px;
  font-weight: 700;
  color: var(--text-primary);
  letter-spacing: -0.01em;
}

.brand-sub {
  font-size: 11px;
  color: var(--text-muted);
}

.sidebar-nav {
  flex: 1;
  overflow-y: auto;
  padding: 14px 10px;
}

.nav-group {
  margin-bottom: 18px;
}

.nav-group-header {
  font-size: 11px;
  font-weight: 600;
  color: var(--text-muted);
  padding: 4px 10px 6px 10px;
  letter-spacing: 0.02em;
}

.nav-item {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 7px 10px;
  margin-bottom: 2px;
  border-radius: 6px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--text-secondary);
  text-align: left;
  cursor: pointer;
  transition: background-color 0.14s ease, color 0.14s ease;
}

.nav-item:hover {
  background: rgba(255, 255, 255, 0.04);
  color: var(--text-primary);
}

.nav-item.active {
  background: #1a1a20;
  border-color: rgba(255, 255, 255, 0.07);
  color: #fafafa;
}

.nav-label {
  flex: 1;
  font-size: 13px;
  font-weight: 500;
  color: inherit;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.nav-item.active .nav-label {
  font-weight: 600;
}

.nav-badge {
  font-size: 10.5px;
  padding: 1px 6px;
  border-radius: 4px;
  font-weight: 600;
  flex-shrink: 0;
}

.sidebar-footer {
  padding: 12px 14px;
  border-top: 1px solid var(--border-subtle);
}

.operator-card {
  display: flex;
  align-items: center;
  gap: 10px;
}

.operator-avatar {
  width: 28px;
  height: 28px;
  border-radius: 6px;
  background: #1c1c22;
  border: 1px solid var(--border-strong);
  color: var(--text-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 11px;
}

.operator-name {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text-primary);
  line-height: 1.2;
}

.operator-role {
  font-size: 11px;
  color: var(--text-muted);
}

.app-main {
  flex: 1;
  min-width: 0;
  height: 100vh;
  max-height: 100vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.app-topbar {
  flex-shrink: 0;
  z-index: 30;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  height: 46px;
  padding: 0 18px;
  background: var(--bg-canvas);
  border-bottom: 1px solid var(--border-subtle);
}

.topbar-left {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.mobile-menu-btn {
  display: none;
  flex-shrink: 0;
}

.route-breadcrumb {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.topbar-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.topbar-right {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}

.sync-telemetry {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 3px 9px;
  background: var(--bg-panel);
  border: 1px solid var(--border-subtle);
  border-radius: 5px;
  font-size: 11.5px;
}

.sync-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--sig-emerald);
}

.sync-label {
  color: var(--text-secondary);
  font-weight: 500;
}

.sync-time {
  color: var(--text-muted);
  font-size: 11px;
}

.operator-pill {
  display: flex;
  align-items: center;
  padding: 3px 9px;
  background: var(--bg-panel);
  border: 1px solid var(--border-subtle);
  border-radius: 5px;
  font-size: 12px;
}

.op-name {
  color: var(--text-secondary);
  font-weight: 500;
}

.error-banner {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 18px;
  background: rgba(239, 68, 68, 0.12);
  border-bottom: 1px solid rgba(248, 113, 113, 0.3);
  color: #fca5a5;
  font-weight: 500;
}

.app-content {
  flex: 1;
  min-height: 0;
  padding: 12px 16px;
  min-width: 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.mobile-backdrop {
  display: none;
}

@media (max-width: 960px) {
  .app-content {
    overflow-y: auto;
    padding: 12px;
  }
  .app-sidebar {
    position: fixed;
    left: 0;
    top: 0;
    bottom: 0;
    transform: translateX(-100%);
    transition: transform 0.24s var(--ease-out-expo);
  }

  .app-sidebar.mobile-open {
    transform: translateX(0);
  }

  .mobile-backdrop {
    display: block;
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.7);
    z-index: 35;
  }

  .mobile-menu-btn {
    display: inline-flex;
  }

  .sync-telemetry {
    display: none;
  }

  .app-topbar {
    padding: 0 14px;
  }
}
</style>
