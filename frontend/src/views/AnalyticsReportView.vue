<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { usePipelineStore } from '@/stores/pipeline-store'

/**
 * 模組 6：流水線執行紀錄與時程統計（AnalyticsReportView.vue）
 *
 * Phase 3 & Phase 4 精簡：
 * 1. 移除多餘英文膠囊與 CLI 指令文字，改用直覺繁體中文標籤。
 * 2. 下方兩張寬表格改為「工單週期彙總 / 站點事件明細」頁籤切換，畫面清爽不擁擠。
 */
const store = usePipelineStore()

const activeTableTab = ref<'SUMMARY' | 'EVENTS'>('SUMMARY')
const filterTicketId = ref('ALL')
const filterStage = ref('ALL')

const STAGE_ORDER = [
  { id: 'S1', label: '站點 1｜SDD 需求整理', color: '#0ea5e9' },
  { id: 'S2', label: '站點 2｜SDD 規格設計', color: '#38bdf8' },
  { id: 'GATE_1', label: 'GATE 1｜規格確認簽核', color: '#facc15' },
  { id: 'S3', label: '站點 3｜BDD 驗收情境', color: '#8b5cf6' },
  { id: 'S4', label: '站點 4｜TDD 測試鎖定', color: '#ef4444' },
  { id: 'S5', label: '站點 5｜TDD 程式實作', color: '#10b981' },
  { id: 'S6', label: '站點 6｜審查報告產出', color: '#14b8a6' },
  { id: 'GATE_2', label: 'GATE 2｜程式碼審查簽核', color: '#f59e0b' },
  { id: 'GATE_3', label: 'GATE 3｜UAT 驗收歸檔', color: '#22c55e' },
]

/** 各工單交付週期與一次通過率統計表 */
const ticketSummaryRows = computed(() => {
  return store.tickets.map((ticket) => {
    const tEvents = store.events.filter((e) => e.ticketId === ticket.ticketId)
    const totalSeconds = tEvents.reduce((acc, e) => acc + (e.durationSeconds || 0), 0)
    const workMinutes = (totalSeconds / 60).toFixed(1)

    let elapsedHours = 4.5
    if (tEvents.length >= 2) {
      const times = tEvents
        .map((e) => Date.parse(e.completedAt || e.startedAt))
        .filter((n) => !Number.isNaN(n))
      if (times.length >= 2) {
        const diffH = (Math.max(...times) - Math.min(...times)) / (1000 * 3600)
        elapsedHours = Math.max(0.5, diffH)
      }
    }

    const approvedCount = ticket.auditHistory.filter((a) => a.action === 'APPROVED').length
    const rejectedCount = Math.max(
      ticket.reworkCount,
      ticket.auditHistory.filter((a) => a.action === 'REJECTED').length
    )

    return {
      ticketId: ticket.ticketId,
      featureId: ticket.featureId,
      title: ticket.title,
      currentStage: ticket.currentStage,
      elapsedHours: elapsedHours.toFixed(1),
      elapsedDays: (elapsedHours / 24).toFixed(2),
      workMinutes,
      approvedCount,
      reworkCount: rejectedCount,
      firstPass: rejectedCount === 0,
    }
  })
})

/** 全域 KPI 指標 */
const kpiMetrics = computed(() => {
  const rows = ticketSummaryRows.value
  const totalTickets = rows.length
  const totalMinutes = rows.reduce((acc, r) => acc + Number(r.workMinutes), 0)
  const firstPassCount = rows.filter((r) => r.firstPass).length
  const firstPassRate =
    totalTickets > 0 ? ((firstPassCount / totalTickets) * 100).toFixed(1) : '100.0'
  const totalApprovals = rows.reduce((acc, r) => acc + r.approvedCount, 0)
  const totalReworks = rows.reduce((acc, r) => acc + r.reworkCount, 0)

  return {
    totalTickets,
    totalMinutes: totalMinutes.toFixed(0),
    firstPassRate,
    totalApprovals,
    totalReworks,
  }
})

/** 各站點平均耗時統計 */
const stationDurationStats = computed(() => {
  const stats = STAGE_ORDER.map((st) => {
    const matched = store.events.filter((e) => e.stationId === st.id)
    const totalSec = matched.reduce((acc, e) => acc + (e.durationSeconds || 0), 0)
    const avgMin = matched.length > 0 ? totalSec / matched.length / 60 : 0
    return {
      ...st,
      eventCount: matched.length,
      avgMinutes: Number(avgMin.toFixed(1)),
      totalMinutes: Number((totalSec / 60).toFixed(1)),
    }
  })
  const maxAvg = Math.max(...stats.map((s) => s.avgMinutes), 1)
  return stats.map((s) => ({
    ...s,
    widthPercent: Math.max(6, Math.round((s.avgMinutes / maxAvg) * 100)),
  }))
})

/** GATE 1 / 2 / 3 人工簽核通過與退回次數分析 */
const gateAnalysisStats = computed(() => {
  const gates = [
    { id: 'GATE_1', name: 'GATE 1｜規格與影響範圍確認' },
    { id: 'GATE_2', name: 'GATE 2｜程式碼審查與合併確認' },
    { id: 'GATE_3', name: 'GATE 3｜UAT 測試驗收與歸檔' },
  ]

  return gates.map((g) => {
    let approved = 0
    let rejected = 0
    for (const t of store.tickets) {
      for (const h of t.auditHistory) {
        if (h.stage === g.id) {
          if (h.action === 'APPROVED') approved++
          if (h.action === 'REJECTED') rejected++
        }
      }
    }
    const total = Math.max(approved + rejected, 1)
    return {
      ...g,
      approved,
      rejected,
      passRate: Math.round((approved / total) * 100),
    }
  })
})

/** 篩選後的歷史事件列表 */
const filteredEvents = computed(() => {
  return [...store.events]
    .reverse()
    .filter((e) => {
      if (filterTicketId.value !== 'ALL' && e.ticketId !== filterTicketId.value) {
        return false
      }
      if (filterStage.value !== 'ALL' && e.stationId !== filterStage.value) {
        return false
      }
      return true
    })
})

onMounted(() => {
  store.fetchPipelineState()
})
</script>

<template>
  <div class="analytics-page">
    <!-- 頂部 KPI 儀表板 -->
    <section class="kpi-grid">
      <div class="kpi-card cr-panel">
        <div class="kpi-label">納管工單總數</div>
        <div class="kpi-value mono-num" data-testid="kpi-total-tickets">
          {{ kpiMetrics.totalTickets }} <span class="kpi-unit">件</span>
        </div>
      </div>

      <div class="kpi-card cr-panel">
        <div class="kpi-label">累計實作工時</div>
        <div class="kpi-value mono-num text-sky">
          {{ kpiMetrics.totalMinutes }} <span class="kpi-unit">分鐘</span>
        </div>
      </div>

      <div class="kpi-card cr-panel">
        <div class="kpi-label">一次通過率 (First-Pass)</div>
        <div class="kpi-value mono-num text-emerald">
          {{ kpiMetrics.firstPassRate }}%
        </div>
      </div>

      <div class="kpi-card cr-panel">
        <div class="kpi-label">Gate 簽核 / 退回</div>
        <div class="kpi-value mono-num text-amber" data-testid="kpi-gate-summary">
          {{ kpiMetrics.totalApprovals }} 簽核 / {{ kpiMetrics.totalReworks }} 退回
        </div>
      </div>
    </section>

    <!-- 雙欄視覺化分析圖表 -->
    <section class="charts-grid">
      <!-- 圖表 1：各站點耗時統計橫向長條圖 -->
      <div class="chart-card cr-panel">
        <div class="chart-header">
          <h3>各站點與關卡平均作業耗時（分鐘）</h3>
        </div>

        <div class="bar-chart-list" data-testid="station-duration-chart">
          <div
            v-for="item in stationDurationStats"
            :key="item.id"
            class="bar-row"
          >
            <div class="bar-label-col">
              <strong class="mono-num">{{ item.id }}</strong>
              <span>{{ item.label.split('｜')[1] }}</span>
            </div>
            <div class="bar-track-col">
              <div
                class="bar-fill"
                :style="{
                  width: `${item.widthPercent}%`,
                  backgroundColor: item.color,
                }"
              />
            </div>
            <div class="bar-val-col mono-num">
              <strong>{{ item.avgMinutes }}m</strong>
              <span class="sub-cnt">({{ item.eventCount }})</span>
            </div>
          </div>
        </div>
      </div>

      <!-- 圖表 2：GATE 1 / 2 / 3 簽核通過與退回修改次數分析 -->
      <div class="chart-card cr-panel">
        <div class="chart-header">
          <h3>人工簽核關卡（Gate 1～3）通過率分析</h3>
        </div>

        <div class="gate-stats-stack" data-testid="gate-analysis-chart">
          <div
            v-for="gate in gateAnalysisStats"
            :key="gate.id"
            class="gate-stat-box"
          >
            <div class="gate-stat-top">
              <strong>{{ gate.name }}</strong>
              <span class="mono-num pass-rate-badge">
                通過率 {{ gate.passRate }}%
              </span>
            </div>

            <div class="dual-progress-track">
              <div
                class="dual-fill-approve"
                :style="{ width: `${gate.passRate}%` }"
              />
              <div
                class="dual-fill-reject"
                :style="{ width: `${100 - gate.passRate}%` }"
              />
            </div>

            <div class="gate-stat-metrics mono-num">
              <span class="text-emerald">
                簽核：<strong>{{ gate.approved }}</strong> 次
              </span>
              <span class="text-rose">
                退回：<strong>{{ gate.rejected }}</strong> 次
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 下方表格面板（頁籤切換：工單週期彙總 vs. 站點事件明細） -->
    <section class="summary-table-panel cr-panel">
      <div class="chart-header">
        <div class="table-tabs">
          <button
            type="button"
            class="cr-btn"
            :class="{ 'cr-btn-primary': activeTableTab === 'SUMMARY' }"
            @click="activeTableTab = 'SUMMARY'"
          >
            工單週期與一次通過統計表
          </button>
          <button
            type="button"
            class="cr-btn"
            :class="{ 'cr-btn-primary': activeTableTab === 'EVENTS' }"
            @click="activeTableTab = 'EVENTS'"
          >
            站點執行紀錄明細 ({{ filteredEvents.length }} 筆)
          </button>
        </div>

        <div v-if="activeTableTab === 'EVENTS'" class="log-filters">
          <select v-model="filterTicketId" class="cr-select mono-num">
            <option value="ALL">全部工單</option>
            <option
              v-for="t in store.tickets"
              :key="t.ticketId"
              :value="t.ticketId"
            >
              {{ t.ticketId }}
            </option>
          </select>

          <select v-model="filterStage" class="cr-select mono-num">
            <option value="ALL">全部關卡</option>
            <option v-for="st in STAGE_ORDER" :key="st.id" :value="st.id">
              {{ st.id }}
            </option>
          </select>
        </div>
      </div>

      <!-- 頁籤 1：工單週期統計表 -->
      <div v-if="activeTableTab === 'SUMMARY'" class="table-scroll">
        <table class="cr-data-table mono-num" data-testid="cycle-time-summary-table">
          <thead>
            <tr>
              <th>需求單號</th>
              <th>功能代號</th>
              <th>工單標題</th>
              <th>目前關卡</th>
              <th>總經過時間</th>
              <th>累計工時</th>
              <th>簽核次數</th>
              <th>退回次數</th>
              <th>一次通過</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in ticketSummaryRows" :key="row.ticketId">
              <td><strong class="text-sky">{{ row.ticketId }}</strong></td>
              <td>{{ row.featureId }}</td>
              <td class="sans-cell">{{ row.title }}</td>
              <td>
                <span
                  class="cr-badge"
                  :class="
                    row.currentStage.startsWith('GATE_')
                      ? 'cr-badge-amber'
                      : row.currentStage === 'ARCHIVED'
                        ? 'cr-badge-emerald'
                        : 'cr-badge-sky'
                  "
                >
                  {{ row.currentStage }}
                </span>
              </td>
              <td>{{ row.elapsedDays }} 天 ({{ row.elapsedHours }}h)</td>
              <td>{{ row.workMinutes }} 分鐘</td>
              <td class="text-emerald">{{ row.approvedCount }} 次</td>
              <td :class="row.reworkCount > 0 ? 'text-rose' : ''">
                {{ row.reworkCount }} 次
              </td>
              <td>
                <span
                  class="cr-badge"
                  :class="row.firstPass ? 'cr-badge-emerald' : 'cr-badge-amber'"
                >
                  {{ row.firstPass ? 'PASS' : '曾退回' }}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- 頁籤 2：歷史事件明細表 -->
      <div v-else class="table-scroll">
        <table class="cr-data-table mono-num">
          <thead>
            <tr>
              <th>完成時間</th>
              <th>需求單號</th>
              <th>關卡</th>
              <th>結果</th>
              <th>操作人</th>
              <th>耗時</th>
              <th>紀錄摘要與意見</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="ev in filteredEvents" :key="ev.eventId">
              <td>{{ ev.completedAt.slice(0, 19).replace('T', ' ') }}</td>
              <td><strong class="text-sky">{{ ev.ticketId }}</strong></td>
              <td>{{ ev.stationId }}</td>
              <td>
                <span
                  class="cr-badge"
                  :class="
                    ev.status === 'APPROVED' || ev.status === 'COMPLETED'
                      ? 'cr-badge-emerald'
                      : ev.status === 'REJECTED'
                        ? 'cr-badge-rose'
                        : 'cr-badge-amber'
                  "
                >
                  {{ ev.status }}
                </span>
              </td>
              <td>{{ ev.reviewer || 'PM Aaron' }}</td>
              <td>{{ Math.round((ev.durationSeconds || 0) / 60) }}m</td>
              <td class="sans-cell">{{ ev.note }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>

<style scoped>
.analytics-page {
  flex: 1;
  min-height: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
  overflow: hidden;
}

.kpi-grid {
  flex-shrink: 0;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}

.kpi-card {
  padding: 10px 14px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.kpi-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-muted);
}

.kpi-value {
  font-size: 18px;
  font-weight: 700;
  color: var(--text-primary);
}

.kpi-unit {
  font-size: 12px;
  font-weight: 500;
  color: var(--text-secondary);
}

.charts-grid {
  flex-shrink: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 10px;
}

.chart-card {
  padding: 10px 14px;
  min-width: 0;
}

.summary-table-panel {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  padding: 10px 14px;
  min-width: 0;
  overflow: hidden;
}

.chart-header {
  flex-shrink: 0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  padding-bottom: 8px;
  margin-bottom: 8px;
  border-bottom: 1px solid var(--border-subtle);
  flex-wrap: wrap;
}

.chart-header h3 {
  margin: 0;
  font-size: 13.5px;
  font-weight: 700;
}

.table-tabs {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.bar-chart-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.bar-row {
  display: grid;
  grid-template-columns: 150px minmax(0, 1fr) 72px;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}

.bar-label-col {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--text-secondary);
  white-space: nowrap;
}

.bar-track-col {
  height: 8px;
  background: #18181d;
  border-radius: 999px;
  overflow: hidden;
}

.bar-fill {
  height: 100%;
  border-radius: 999px;
  transition: width 0.4s var(--ease-out-expo);
}

.bar-val-col {
  text-align: right;
  font-size: 12px;
}

.sub-cnt {
  color: var(--text-muted);
  font-size: 11px;
  margin-left: 3px;
}

.gate-stats-stack {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.gate-stat-box {
  background: #151519;
  border: 1px solid var(--border-subtle);
  border-radius: 6px;
  padding: 7px 11px;
}

.gate-stat-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 5px;
  font-size: 12px;
}

.pass-rate-badge {
  font-size: 12px;
  font-weight: 600;
  color: #6ee7b7;
}

.dual-progress-track {
  display: flex;
  height: 7px;
  border-radius: 999px;
  overflow: hidden;
  background: #222228;
  margin-bottom: 7px;
}

.dual-fill-approve {
  background: var(--sig-emerald);
}

.dual-fill-reject {
  background: var(--sig-rose);
}

.gate-stat-metrics {
  display: flex;
  gap: 18px;
  font-size: 12px;
}

.log-filters {
  display: flex;
  gap: 8px;
}

.table-scroll {
  flex: 1;
  min-height: 0;
  overflow-x: auto;
  overflow-y: auto;
}

.cr-data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12.5px;
}

.cr-data-table th,
.cr-data-table td {
  padding: 8px 12px;
  border-bottom: 1px solid var(--border-subtle);
  text-align: left;
  white-space: nowrap;
}

.cr-data-table th {
  background: #141418;
  color: var(--text-muted);
  font-weight: 600;
}

.cr-data-table td.sans-cell {
  font-family: var(--font-sans);
  white-space: normal;
  min-width: 200px;
}

.text-sky {
  color: var(--text-primary);
}
.text-emerald {
  color: #34d399;
}
.text-amber {
  color: #fbbf24;
}
.text-rose {
  color: #f87171;
}

@media (max-width: 1120px) {
  .kpi-grid {
    grid-template-columns: repeat(2, 1fr);
  }
  .charts-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 640px) {
  .kpi-grid {
    grid-template-columns: 1fr;
  }
  .bar-row {
    grid-template-columns: 1fr;
  }
}
</style>
