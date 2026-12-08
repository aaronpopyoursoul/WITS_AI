CREATE TABLE IF NOT EXISTS dtpol001 (
    pol_no VARCHAR(16) PRIMARY KEY,
    ins_id_no VARCHAR(12),
    pol_sts_cd CHAR(2),
    eff_dt DATE
);

INSERT INTO dtpol001 (pol_no, ins_id_no, pol_sts_cd, eff_dt) VALUES
('P20260001', 'A120000789', '01', DATE '2026-01-01'),
('P20260011', 'A120000789', '01', DATE '2026-01-01'),
('P20260014', 'A120000789', '01', DATE '2026-03-01');

INSERT INTO dtcls001 (pol_no, cls_cd, cls_nm, cls_txt, appl_from_dt, appl_to_dt) VALUES
('P20260001', 'CL-A', '意外傷害', REPEAT('甲', 90), DATE '2026-11-15', DATE '2026-11-15'),
('P20260001', 'CL-B', '醫療給付', '短文', DATE '2026-01-01', NULL),
('P20260001', 'CL-OLD', '舊條款', '已過期', DATE '2026-01-01', DATE '2026-11-14'),
('P20260001', 'CL-NEW', '未生效條款', '尚未生效', DATE '2026-11-16', NULL),
('P20260011', 'CL-01', '傷害', '傷害' || REPEAT('乙', 90), DATE '2026-01-01', NULL),
('P20260011', 'CL-02', '意外傷害', REPEAT('丙', 10), DATE '2026-01-01', NULL),
('P20260011', 'CL-03', '醫療給付', '一二三四五六七八九十甲乙丙丁戊己庚辛壬癸子丑寅卯辰傷害巳午未申酉戌亥天地玄黃宇宙洪荒日月盈昃辰宿', DATE '2026-01-01', NULL),
('P20260011', 'CL-04', '保費豁免', '無此關鍵字', DATE '2026-01-01', NULL),
('P20260014', 'CL-OLD', '舊條款', '已過期', DATE '2026-01-01', DATE '2026-11-14');
