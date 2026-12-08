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
