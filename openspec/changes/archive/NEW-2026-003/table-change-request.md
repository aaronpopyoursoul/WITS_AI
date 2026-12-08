# 資料表結構異動申請 — NEW-2026-003 (INS02010)

- **申請站點**：站點 2 (`s2-sdd-impact-and-spec`)
- **功能代號**：`INS02010`
- **異動類型**：新增資料表 `DTCLS001`（保單條款適用檔）
- **既有資料表欄位**：不新增、不刪除、不修改 `DTPOL001`、`DTCUS002`、`DTPAY003`、`DTAUD009`

系統架構師與 Tech Lead 已於 2026-11-15 簽核。Flyway 腳本已納入 `backend/src/main/resources/db/migration/V20261115_01__create_dtcls001.sql`。

---

## 1. 異動原因與現有欄位評估

`INS02010` 要依保單號碼列出該保單適用的保單條款，並用關鍵字比對條款名稱與條款內文。資料字典現有欄位無法存放這些內容：

| 資料表 | 現有欄位 | 無法支撐本單的原因 |
| :--- | :--- | :--- |
| `DTPOL001` 保單主檔 | `pol_no`、`ins_id_no`、`pol_sts_cd`、`eff_dt` | 只能確認保單是否存在，以及讀取保單狀態、保單生效日期、要保人身分證字號。沒有條款代號、條款名稱、條款內文或適用期間。 |
| `DTCUS002` 保戶聯絡資料檔 | `pol_no`、`mbl_tel`、`comm_zip`、`comm_addr`、`upd_usr_id`、`upd_ts` | 存放聯絡手機與通訊地址，與保單條款無關。本單不讀寫此表。 |
| `DTPAY003` 續期扣款授權檔 | （資料字典有表，無欄位明細） | 屬扣款授權，與條款查詢無關。本單不讀寫此表。 |
| `DTAUD009` 保全變更稽核紀錄檔 | `aud_id`、`pol_no`、`chg_type`、`before_json`、`after_json`、`opr_usr_id`、`created_at` | 存放保全變更前後快照。本單是唯讀查詢，不寫稽核，也不把條款內文塞進既有稽核欄位。 |

因此申請新增 `DTCLS001`。執行期 `INS02010` 對此表與 `DTPOL001` 都只做查詢。條款維護畫面不在本單範圍，遷移腳本只建表，不寫入資料列。

---

## 2. 預計執行的 DDL（Flyway）

- **檔案**：`backend/src/main/resources/db/migration/V20261115_01__create_dtcls001.sql`
- **實體表名**：`dtcls001`
- **不建立指向 `dtpol001` 的外鍵**。本專案尚無 `DTPOL001` 的遷移檔，外鍵會把新表的建立順序綁死。保單是否存在改由 `INS02010` 先查保單主檔判斷。

```sql
CREATE TABLE dtcls001 (
    cls_id        BIGSERIAL     PRIMARY KEY,
    pol_no        VARCHAR(16)   NOT NULL,
    cls_cd        VARCHAR(20)   NOT NULL,
    cls_nm        VARCHAR(100)  NOT NULL,
    cls_txt       TEXT          NOT NULL,
    appl_from_dt  DATE          NOT NULL,
    appl_to_dt    DATE          NULL,
    CONSTRAINT ck_dtcls001_text_present CHECK (
        char_length(btrim(cls_cd)) > 0
        AND char_length(btrim(cls_nm)) > 0
        AND char_length(btrim(cls_txt)) > 0
    ),
    CONSTRAINT ck_dtcls001_appl_range CHECK (
        appl_to_dt IS NULL OR appl_to_dt >= appl_from_dt
    ),
    CONSTRAINT uq_dtcls001_pol_cls UNIQUE (pol_no, cls_cd)
);

CREATE INDEX idx_dtcls001_pol_no ON dtcls001 (pol_no);

COMMENT ON TABLE dtcls001 IS '保單條款適用檔';
COMMENT ON COLUMN dtcls001.cls_id IS '條款列流水號';
COMMENT ON COLUMN dtcls001.pol_no IS '保單號碼，對應 DTPOL001.pol_no';
COMMENT ON COLUMN dtcls001.cls_cd IS '條款代號';
COMMENT ON COLUMN dtcls001.cls_nm IS '條款名稱';
COMMENT ON COLUMN dtcls001.cls_txt IS '條款內文';
COMMENT ON COLUMN dtcls001.appl_from_dt IS '適用起日（含當日）';
COMMENT ON COLUMN dtcls001.appl_to_dt IS '適用迄日（含當日）；NULL 表示尚未結束';
```

建議於歸檔站點把上表補進 `openspec/specs/data-dictionary.md`。該檔不在本單 `allowedFiles`，避免規格尚未簽核就改系統現況字典。

| 資料庫欄位名 | 資料型別 | DTO 屬性名 | 說明 |
| :--- | :--- | :--- | :--- |
| `cls_id` | `BIGSERIAL` | （不回傳前端） | 主鍵 |
| `pol_no` | `VARCHAR(16)` | `policyNo` | 保單號碼 |
| `cls_cd` | `VARCHAR(20)` | `clauseCode` | 條款代號 |
| `cls_nm` | `VARCHAR(100)` | `clauseName` | 條款名稱 |
| `cls_txt` | `TEXT` | `clauseText` | 條款內文。只存在 `PolicyClauseRecordDto`，API 改回 `excerpt` |
| `appl_from_dt` | `DATE` | `applicableFrom` | 適用起日 |
| `appl_to_dt` | `DATE` | `applicableTo` | 適用迄日，可空 |

---

## 3. 受影響功能與退版復原

- **直接使用新表的功能**：`INS02010`。
- **共用 `DTPOL001`、建議迴歸的功能**：`INS01010`（保單聯絡資料）、`INSA0010`（保單狀態即時查詢）。本申請不改這張表的欄位。迴歸目的，是確認日後若在同一支 `DTPOL001Mapper` 補上 `selectByPolicyNo`，既有讀取結果仍與現況規格一致。
- **復原做法**：於新的 Flyway 修復版本執行 `DROP TABLE IF EXISTS dtcls001;`。不需還原 `DTPOL001`。已部署的 `INS02010` 程式須一併下線，避免查詢指向已刪除的表。

---

## 4. 簽核

| 角色 | 結果 | 日期 |
| :--- | :--- | :--- |
| 系統架構師 | 已簽核 | 2026-11-15 |
| Tech Lead | 已簽核 | 2026-11-15 |
| SA / SD（Gate 1） | 已簽核 | 2026-11-15 |
