# 影響範圍分析與規格變更說明書 — CR-2026-001 (INS01010)

- **產出站點**：站點 2 (`s2-ssd-impact-and-spec`)
- **確認關卡**：Gate 1 — 已由 SA 確認通過
- **是否異動資料表結構**：否

---

## 第一部分：影響範圍分析

### 1. 使用資料表清單
| 資料表代號 | 讀寫方式 | 使用欄位 | 是否需修改表結構 |
| :--- | :--- | :--- | :--- |
| `DTPOL001` | 唯讀 | `pol_no`, `pol_sts_cd`, `ins_id_no` | 否 |
| `DTCUS002` | 讀寫 | `pol_no`, `mbl_tel`, `comm_zip`, `comm_addr`, `upd_usr_id`, `upd_ts` | 否 |
| `DTAUD009` | 新增 | `pol_no`, `chg_type`, `before_json`, `after_json`, `opr_usr_id`, `created_at` | 否 |

### 2. 允許新增或修改的檔案清單
| 分層 | 檔案路徑 | 動作 | 修改說明 |
| :--- | :--- | :--- | :--- |
| `DTO` | `backend/.../dto/PolicyContactRespDto.java` | `MODIFY` | 新增 `boolean remindReinstatement` 屬性 |
| `CONVERTER` | `backend/.../converter/PolicyContactConverter.java` | `MODIFY` | 依保單狀態設定 `remindReinstatement` 值 |
| `SERVICE` | `backend/.../service/impl/INS01010ServiceImpl.java` | `MODIFY` | 放寬允許 `LAPSED` 狀態辦理變更 |
| `FRONTEND_VIEW` | `frontend/src/views/INS01010View.vue` | `MODIFY` | 顯示 `ins01010-reinstatement-alert` 復效提醒 |

### 3. 建議一併執行迴歸測試的關聯功能
- `INSA0010`（共用 `DTPOL001` 與 `PolicyStatusEnum` 定義）

---

## 第二部分：規格變更內容 (Spec Delta)

### `[修改]` BR-INS01010-01（保單狀態檢查）
- **修改前**：僅允許保單狀態為 `EFFECTIVE` (`'01'`) 之保單辦理聯絡資料線上變更。
- **修改後**：允許保單狀態為 `EFFECTIVE` (`'01'`) 或 `LAPSED` (`'02'`) 之保單辦理聯絡資料線上變更；若為 `SURRENDERED` (`'09'`) 則回傳 HTTP `422`（錯誤代碼 `ERR_POLICY_SURRENDERED`）。

### `[新增]` BR-INS01010-05（停效保單復效提醒旗標）
- `PUT /api/v1/policies/{policyNo}/contact` 回傳之 `PolicyContactRespDto` 新增欄位 `remindReinstatement` (`boolean`)。
- 當 `policyStatus == PolicyStatusEnum.LAPSED` 時回傳 `true`，其餘狀態回傳 `false`。
- 前端 `INS01010View.vue` 收到 `remindReinstatement == true` 時，於畫面顯示「此保單目前為停效狀態，請提醒保戶辦理復效」提示框（`data-testid="ins01010-reinstatement-alert"`）。

---

## Gate 1 人工確認紀錄
- [x] 允許修改檔案清單已涵蓋本次需求且無影響無關模組
- [x] DTO 與 Entity 已透過 Converter 隔離，且未異動資料表結構
- **確認人員 / 日期**：SA（2026-11-10）
