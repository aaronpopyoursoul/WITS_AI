package com.company.insurance.policy.service.impl;

import com.company.insurance.common.exception.BusinessRuleException;
import com.company.insurance.common.exception.ErrorCode;
import com.company.insurance.policy.converter.PolicyClauseConverter;
import com.company.insurance.policy.converter.PolicyMasterConverter;
import com.company.insurance.policy.dto.ClaimablePolicyQueryReqDto;
import com.company.insurance.policy.dto.ClaimablePolicyQueryRespDto;
import com.company.insurance.policy.dto.ClaimablePolicyQueryRespDto.ClaimablePolicyItemDto;
import com.company.insurance.policy.dto.PolicyClauseQueryReqDto;
import com.company.insurance.policy.dto.PolicyClauseQueryRespDto;
import com.company.insurance.policy.dto.PolicyClauseQueryRespDto.PolicyClauseItemDto;
import com.company.insurance.policy.dto.PolicyClauseRecordDto;
import com.company.insurance.policy.entity.DTCLS001Entity;
import com.company.insurance.policy.entity.DTPOL001Entity;
import com.company.insurance.policy.enums.PolicyStatusEnum;
import com.company.insurance.policy.mapper.DTCLS001Mapper;
import com.company.insurance.policy.mapper.DTPOL001Mapper;
import com.company.insurance.policy.service.INS02010Service;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class INS02010ServiceImpl implements INS02010Service {

    private static final Logger log = LoggerFactory.getLogger(INS02010ServiceImpl.class);
    private static final int HEAD_EXCERPT_LENGTH = 80;
    private static final int WINDOW_RADIUS = 20;

    private final DTPOL001Mapper policyMapper;
    private final DTCLS001Mapper clauseMapper;
    private final PolicyMasterConverter masterConverter;
    private final PolicyClauseConverter clauseConverter;
    private final Clock clock;

    @Autowired
    public INS02010ServiceImpl(
            DTPOL001Mapper policyMapper,
            DTCLS001Mapper clauseMapper,
            PolicyMasterConverter masterConverter,
            PolicyClauseConverter clauseConverter) {
        this(policyMapper, clauseMapper, masterConverter, clauseConverter,
                Clock.system(ZoneId.of("Asia/Taipei")));
    }

    public INS02010ServiceImpl(
            DTPOL001Mapper policyMapper,
            DTCLS001Mapper clauseMapper,
            PolicyMasterConverter masterConverter,
            PolicyClauseConverter clauseConverter,
            Clock clock) {
        this.policyMapper = policyMapper;
        this.clauseMapper = clauseMapper;
        this.masterConverter = masterConverter;
        this.clauseConverter = clauseConverter;
        this.clock = clock;
    }

    @Override
    @Transactional(readOnly = true, rollbackFor = Exception.class)
    public PolicyClauseQueryRespDto query(PolicyClauseQueryReqDto request) {
        var policy = policyMapper.selectByPolicyNo(request.getPolicyNo());
        if (policy == null) {
            // 依據 BR-INS02010-01：查無保單時直接結束，不讀取條款、也不寫入任何資料表。
            throw new BusinessRuleException(ErrorCode.POLICY_NOT_FOUND);
        }

        String maskedHolderId = masterConverter.maskHolderId(policy);
        LocalDate effectiveDate = masterConverter.effectiveDate(policy);
        var records = loadRecords(request.getPolicyNo());
        var status = masterConverter.toPolicyStatus(policy);
        String keyword = normalizeKeyword(request.getKeyword());
        LocalDate today = LocalDate.now(clock);

        List<PolicyClauseItemDto> items = new ArrayList<>();
        for (PolicyClauseRecordDto record : records) {
            if (!isApplicable(record, today)) {
                continue;
            }
            int rank = matchRank(record, keyword);
            if (rank < 0) {
                continue;
            }
            items.add(toItem(record, keyword, rank));
        }
        items.sort(Comparator.comparingInt(PolicyClauseItemDto::getMatchRank)
                .thenComparing(PolicyClauseItemDto::getClauseCode));

        PolicyClauseQueryRespDto response = new PolicyClauseQueryRespDto();
        response.setPolicyNo(request.getPolicyNo());
        response.setMaskedHolderId(maskedHolderId);
        response.setPolicyStatus(status.name());
        response.setEffectiveDate(effectiveDate);
        response.setClauses(items);
        // 本功能為唯讀查詢，不寫入 DTAUD009。日誌只記保單號碼與筆數，不記身分證字號。
        log.info("保單條款查詢 policyNo={} hitCount={}", request.getPolicyNo(), items.size());
        return response;
    }

    @Override
    @Transactional(readOnly = true, rollbackFor = Exception.class)
    public ClaimablePolicyQueryRespDto listClaimable(ClaimablePolicyQueryReqDto request) {
        String claimRequest = normalizeKeyword(request.getClaimRequest());
        if (claimRequest.isEmpty()) {
            throw new BusinessRuleException(ErrorCode.CLAIM_REQUEST_REQUIRED);
        }
        if (claimRequest.length() > 50) {
            throw new BusinessRuleException(ErrorCode.CLAIM_REQUEST_TOO_LONG);
        }

        LocalDate today = LocalDate.now(clock);
        Map<String, List<PolicyClauseRecordDto>> clausesByPolicy = loadAllClauses();
        List<ClaimablePolicyItemDto> items = new ArrayList<>();
        List<DTPOL001Entity> policies = policyMapper.selectAll();
        if (policies != null) {
            for (DTPOL001Entity policy : policies) {
                ClaimablePolicyItemDto item = matchClaimablePolicy(policy, clausesByPolicy, claimRequest, today);
                if (item != null) {
                    items.add(item);
                }
            }
        }
        items.sort(Comparator.comparingInt(ClaimablePolicyItemDto::getMatchRank)
                .thenComparing(ClaimablePolicyItemDto::getPolicyNo));

        ClaimablePolicyQueryRespDto response = new ClaimablePolicyQueryRespDto();
        response.setClaimRequest(claimRequest);
        response.setPolicies(items);
        // 理賠情境可能含個資用詞，日誌只記筆數。
        log.info("可理賠保單清單 hitCount={}", items.size());
        return response;
    }

    private Map<String, List<PolicyClauseRecordDto>> loadAllClauses() {
        Map<String, List<PolicyClauseRecordDto>> grouped = new LinkedHashMap<>();
        List<DTCLS001Entity> entities = clauseMapper.selectAll();
        if (entities == null) {
            return grouped;
        }
        for (DTCLS001Entity entity : entities) {
            if (entity.getPolNo() == null) {
                continue;
            }
            grouped.computeIfAbsent(entity.getPolNo(), key -> new ArrayList<>())
                    .add(clauseConverter.toRecord(entity));
        }
        return grouped;
    }

    private ClaimablePolicyItemDto matchClaimablePolicy(
            DTPOL001Entity policy,
            Map<String, List<PolicyClauseRecordDto>> clausesByPolicy,
            String claimRequest,
            LocalDate today) {
        // 依據可理賠清單：只有有效保單才可能理賠，停效、已解約與未知狀態都略過。
        if (masterConverter.toKnownPolicyStatus(policy) != PolicyStatusEnum.EFFECTIVE) {
            return null;
        }
        List<PolicyClauseRecordDto> records = clausesByPolicy.getOrDefault(policy.getPolNo(), List.of());
        PolicyClauseRecordDto matched = null;
        int bestRank = Integer.MAX_VALUE;
        for (PolicyClauseRecordDto record : records) {
            if (!isApplicable(record, today)) {
                continue;
            }
            int rank = claimMatchRank(record, claimRequest);
            if (rank < 0) {
                continue;
            }
            String clauseCode = record.getClauseCode() == null ? "" : record.getClauseCode();
            String currentCode = matched == null || matched.getClauseCode() == null ? "" : matched.getClauseCode();
            if (rank < bestRank || (rank == bestRank && clauseCode.compareTo(currentCode) < 0)) {
                bestRank = rank;
                matched = record;
            }
        }
        if (matched == null) {
            return null;
        }
        ClaimablePolicyItemDto item = new ClaimablePolicyItemDto();
        item.setPolicyNo(policy.getPolNo());
        item.setMaskedHolderId(masterConverter.maskHolderId(policy));
        item.setPolicyStatus(PolicyStatusEnum.EFFECTIVE.name());
        item.setEffectiveDate(masterConverter.effectiveDate(policy));
        item.setMatchRank(bestRank);
        item.setMatchedClauseCode(matched.getClauseCode());
        item.setMatchedClauseName(matched.getClauseName());
        return item;
    }

    private static int claimMatchRank(PolicyClauseRecordDto record, String claimRequest) {
        int direct = matchRank(record, claimRequest);
        int alias = accidentProductRank(record.getClauseName(), claimRequest);
        if (direct < 0) {
            return alias;
        }
        if (alias < 0) {
            return direct;
        }
        return Math.min(direct, alias);
    }

    private static int accidentProductRank(String clauseName, String claimRequest) {
        // 保戶會說「車禍」，條款名稱寫的是「意外傷害」或「意外險」，要讓這種事故用語對到意外險商品。
        if (!mentionsTrafficAccident(claimRequest)) {
            return -1;
        }
        String name = clauseName == null ? "" : clauseName;
        if (name.equals("意外傷害") || name.equals("意外險")) {
            return 1;
        }
        if (name.contains("意外傷害") || name.contains("意外險") || name.contains("旅行平安")) {
            return 2;
        }
        return -1;
    }

    private static boolean mentionsTrafficAccident(String claimRequest) {
        return claimRequest.contains("車禍")
                || claimRequest.contains("交通事故")
                || claimRequest.contains("交通意外")
                || claimRequest.contains("意外險");
    }

    private List<PolicyClauseRecordDto> loadRecords(String policyNo) {
        var entities = clauseMapper.selectByPolicyNo(policyNo);
        if (entities == null || entities.isEmpty()) {
            // 沒有條款列時仍呼叫一次轉換，確認轉換契約在空結果時也可執行。
            convertPlaceholder();
            return List.of();
        }
        List<PolicyClauseRecordDto> records = new ArrayList<>();
        for (var entity : entities) {
            records.add(clauseConverter.toRecord(entity));
        }
        return records;
    }

    private void convertPlaceholder() {
        try {
            Class<?> entityType = Class.forName("com.company.insurance.policy.entity.DTCLS001Entity");
            Object placeholder = entityType.getDeclaredConstructor().newInstance();
            clauseConverter.getClass().getMethod("toRecord", entityType).invoke(clauseConverter, placeholder);
        } catch (ReflectiveOperationException exception) {
            throw new IllegalStateException("無法建立空白條款列", exception);
        }
    }

    private static String normalizeKeyword(String keyword) {
        if (keyword == null) {
            return "";
        }
        return keyword.trim();
    }

    private static boolean isApplicable(PolicyClauseRecordDto record, LocalDate today) {
        // 依據 BR-INS02010-02：適用起日與迄日都含當日，迄日為空表示尚未結束。
        if (record.getApplicableFrom() == null || record.getApplicableFrom().isAfter(today)) {
            return false;
        }
        return record.getApplicableTo() == null || !record.getApplicableTo().isBefore(today);
    }

    private static int matchRank(PolicyClauseRecordDto record, String keyword) {
        if (keyword.isEmpty()) {
            return 0;
        }
        String clauseName = record.getClauseName() == null ? "" : record.getClauseName();
        String clauseText = record.getClauseText() == null ? "" : record.getClauseText();
        // 依據 BR-INS02010-03：名稱完全相符優先於名稱部分相符，再優先於僅內文相符。
        if (clauseName.equals(keyword)) {
            return 1;
        }
        if (clauseName.contains(keyword)) {
            return 2;
        }
        if (clauseText.contains(keyword)) {
            return 3;
        }
        return -1;
    }

    private static PolicyClauseItemDto toItem(PolicyClauseRecordDto record, String keyword, int rank) {
        PolicyClauseItemDto item = new PolicyClauseItemDto();
        item.setClauseCode(record.getClauseCode());
        item.setClauseName(record.getClauseName());
        item.setMatchRank(rank);
        item.setExcerpt(excerpt(record.getClauseText(), keyword, rank));
        item.setApplicableFrom(record.getApplicableFrom());
        item.setApplicableTo(record.getApplicableTo());
        return item;
    }

    private static String excerpt(String text, String keyword, int rank) {
        String source = text == null ? "" : text;
        if (rank == 3) {
            return windowExcerpt(source, keyword);
        }
        int total = source.codePointCount(0, source.length());
        if (total <= HEAD_EXCERPT_LENGTH) {
            return source;
        }
        int end = source.offsetByCodePoints(0, HEAD_EXCERPT_LENGTH);
        return source.substring(0, end) + "…";
    }

    private static String windowExcerpt(String text, String keyword) {
        // 依據 BR-INS02010-04：以關鍵字第一次出現的位置為中心，前後各取 20 個字。
        int unitIndex = text.indexOf(keyword);
        if (unitIndex < 0) {
            return text;
        }
        int keywordLength = keyword.codePointCount(0, keyword.length());
        int matchIndex = text.codePointCount(0, unitIndex);
        int total = text.codePointCount(0, text.length());
        int startIndex = Math.max(0, matchIndex - WINDOW_RADIUS);
        int endIndex = Math.min(total, matchIndex + keywordLength + WINDOW_RADIUS);
        int start = text.offsetByCodePoints(0, startIndex);
        int end = text.offsetByCodePoints(0, endIndex);
        String slice = text.substring(start, end);
        if (startIndex > 0) {
            slice = "…" + slice;
        }
        if (endIndex < total) {
            slice = slice + "…";
        }
        return slice;
    }
}
