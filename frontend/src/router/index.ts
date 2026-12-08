import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'

/**
 * 企業級軟體交付管理平台路由配置
 * 依據前端效能規範：全面採用動態載入 () => import(...)
 */
const routes: RouteRecordRaw[] = [
  {
    path: '/',
    alias: ['/board'],
    name: 'pipeline-board',
    component: () => import('@/views/PipelineBoardView.vue'),
    meta: {
      title: '變更工單看板',
      code: 'MOD-01',
    },
  },
  {
    path: '/stations',
    name: 'station-workspace',
    component: () => import('@/views/StationWorkspaceView.vue'),
    meta: {
      title: '站點作業與簽核',
      code: 'MOD-02',
    },
  },
  {
    path: '/system-specs',
    name: 'system-specs',
    component: () => import('@/views/SystemSpecsView.vue'),
    meta: {
      title: '系統規格與字典',
      code: 'MOD-03',
    },
  },
  {
    path: '/dev-test-rules',
    name: 'dev-test-rules',
    component: () => import('@/views/DevTestRulesView.vue'),
    meta: {
      title: '工程與測試規範',
      code: 'MOD-04',
    },
  },
  {
    path: '/overview',
    name: 'pipeline-overview',
    component: () => import('@/views/PipelineOverviewView.vue'),
    meta: {
      title: '交付架構全景圖',
      code: 'MOD-05',
    },
  },
  {
    path: '/analytics',
    name: 'analytics-report',
    component: () => import('@/views/AnalyticsReportView.vue'),
    meta: {
      title: '交付效能與稽核',
      code: 'MOD-06',
    },
  },
  {
    path: '/ai-workspace',
    name: 'ai-workspace',
    component: () => import('@/views/AiAgentWorkspaceView.vue'),
    meta: {
      title: 'AI 規格協作中心',
      code: 'MOD-07',
    },
  },
  {
    path: '/live-demo',
    alias: ['/policy-clauses'],
    name: 'feature-demo',
    component: () => import('@/views/FeatureDemoView.vue'),
    meta: {
      title: '業務系統展示與前後端檢視 (Live Demo)',
      code: 'MOD-08',
    },
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

export default router
