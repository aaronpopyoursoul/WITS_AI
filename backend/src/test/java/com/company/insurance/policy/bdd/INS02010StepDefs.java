package com.company.insurance.policy.bdd;

import com.company.insurance.policy.service.INS02010Service;
import io.cucumber.java.After;
import io.cucumber.java.PendingException;
import io.cucumber.java.en.And;
import io.cucumber.java.en.Given;
import io.cucumber.java.en.Then;
import io.cucumber.java.en.When;
import io.cucumber.spring.CucumberContextConfiguration;
import java.util.List;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.web.servlet.MockMvc;

/**
 * INS02010 Cucumber 步驟骨架。
 * 權限由 Spring Security 的 SecurityContext 設定；類別不加 @Component。
 * 商業規則斷言留待後續站點接上 INS02010Service，目前以 PendingException 標示尚未實作。
 */
@CucumberContextConfiguration
@SpringBootTest
@AutoConfigureMockMvc
public class INS02010StepDefs {

    @SuppressWarnings("unused")
    @Autowired
    private INS02010Service ins02010Service;

    @SuppressWarnings("unused")
    @Autowired
    private MockMvc mockMvc;

    @After
    public void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Given("查詢日固定為 {string}，時區為 {string}")
    public void fixQueryDate(String queryDate, String zoneId) {
        pending();
    }

    @Given("操作人員已登入且具備 {string} 權限")
    public void loginWithRole(String role) {
        authenticate(role);
    }

    @Given("操作人員改以角色 {string} 登入系統")
    public void switchRole(String role) {
        authenticate(role);
    }

    @Given("系統存在保單 {string}，保單狀態代碼為 {string}，保單狀態為 {string}，保單生效日期為 {string}，要保人身分證字號為 {string}")
    public void policyExists(String policyNo, String statusCode, String policyStatus, String effectiveDate, String holderId) {
        pending();
    }

    @Given("系統不存在保單 {string}")
    public void policyMissing(String policyNo) {
        pending();
    }

    @Given("保單 {string} 的聯絡手機為 {string}，通訊地址為 {string}")
    public void policyContact(String policyNo, String mobilePhone, String mailingAddress) {
        pending();
    }

    @Given("保單 {string} 有適用條款，條款代號 {string}，條款名稱 {string}，條款內文 {string}，適用起日 {string}，適用迄日 {string}")
    public void clauseWithEndDate(String policyNo, String clauseCode, String clauseName, String clauseText, String applicableFrom, String applicableTo) {
        pending();
    }

    @Given("保單 {string} 有適用條款，條款代號 {string}，條款名稱 {string}，條款內文 {string}，適用起日 {string}，適用迄日為空")
    public void clauseOpenEnded(String policyNo, String clauseCode, String clauseName, String clauseText, String applicableFrom) {
        pending();
    }

    @Given("保單 {string} 有適用條款，條款代號 {string}，條款名稱 {string}，條款內文為 90 個 {string}，適用起日 {string}，適用迄日 {string}")
    public void clauseRepeatedText(String policyNo, String clauseCode, String clauseName, String unit, String applicableFrom, String applicableTo) {
        pending();
    }

    @Given("保單 {string} 有適用條款，條款代號 {string}，條款名稱 {string}，條款內文為 {string} 後接 90 個 {string}，適用起日 {string}，適用迄日為空")
    public void clausePrefixPlusRepeated(String policyNo, String clauseCode, String clauseName, String prefix, String unit, String applicableFrom) {
        pending();
    }

    @Given("保單 {string} 有適用條款，條款代號 {string}，條款名稱 {string}，條款內文為 10 個 {string}，適用起日 {string}，適用迄日為空")
    public void clauseTenUnits(String policyNo, String clauseCode, String clauseName, String unit, String applicableFrom) {
        pending();
    }

    @Given("保單 {string} 有適用條款，條款代號 {string}，條款名稱為 50 個 {string}，條款內文 {string}，適用起日 {string}，適用迄日為空")
    public void clauseNameRepeated(String policyNo, String clauseCode, String unit, String clauseText, String applicableFrom) {
        pending();
    }

    @When("操作人員查詢保單 {string} 的保單條款，不輸入關鍵字")
    public void queryWithoutKeyword(String policyNo) {
        pending();
    }

    @When("操作人員查詢保單 {string} 的保單條款，關鍵字為 {string}")
    public void queryWithKeyword(String policyNo, String keyword) {
        pending();
    }

    @When("操作人員查詢保單 {string} 的保單條款，關鍵字為 50 個 {string}")
    public void queryKeywordLength50(String policyNo, String unit) {
        pending();
    }

    @When("操作人員查詢保單 {string} 的保單條款，關鍵字為 51 個 {string}")
    public void queryKeywordLength51(String policyNo, String unit) {
        pending();
    }

    @Then("系統應回傳狀態碼 {int}")
    public void statusCode(int statusCode) {
        pending();
    }

    @Then("系統應回傳狀態碼 {int} 且錯誤代碼為 {string}")
    public void statusCodeAndError(int statusCode, String errorCode) {
        pending();
    }

    @And("回應的 policyNo 應為 {string}")
    public void policyNoIs(String policyNo) {
        pending();
    }

    @And("回應的 maskedHolderId 應為 {string}")
    public void maskedHolderIdIs(String maskedHolderId) {
        pending();
    }

    @And("回應的 policyStatus 應為 {string}")
    public void policyStatusIs(String policyStatus) {
        pending();
    }

    @And("回應的 effectiveDate 應為 {string}")
    public void effectiveDateIs(String effectiveDate) {
        pending();
    }

    @And("回應的 clauses 依序為 {string}")
    public void clauseOrder(String clauseCodes) {
        pending();
    }

    @And("條款 {string} 的 matchRank 應為 {int}")
    public void matchRankIs(String clauseCode, int matchRank) {
        pending();
    }

    @And("條款 {string} 的 excerpt 應為 {string}")
    public void excerptIs(String clauseCode, String excerpt) {
        pending();
    }

    @And("條款 {string} 的 excerpt 應為前 80 個 {string} 並以 {string} 結尾")
    public void excerptFirst80(String clauseCode, String unit, String suffix) {
        pending();
    }

    @And("條款 {string} 的 excerpt 應為 {string} 後接 78 個 {string} 並以 {string} 結尾")
    public void excerptPrefix78(String clauseCode, String prefix, String unit, String suffix) {
        pending();
    }

    @And("條款 {string} 的 excerpt 應為 10 個 {string}")
    public void excerptTenUnits(String clauseCode, String unit) {
        pending();
    }

    @And("回應不包含條款代號 {string}")
    public void responseOmitsClause(String clauseCode) {
        pending();
    }

    @And("回應內容不包含 {string}")
    public void responseOmitsText(String secret) {
        pending();
    }

    @And("回應內容不包含連續 90 個 {string}")
    public void responseOmitsRepeated(String unit) {
        pending();
    }

    @And("系統日誌不包含 {string}")
    public void logOmits(String secret) {
        pending();
    }

    @And("畫面保單狀態應顯示 {string}")
    public void screenStatus(String label) {
        pending();
    }

    @And("畫面應顯示 data-testid 為 {string}")
    public void testIdVisible(String testId) {
        pending();
    }

    @And("畫面應顯示 data-testid 為 {string} 且內容為 {string}")
    public void testIdText(String testId, String text) {
        pending();
    }

    @And("畫面應顯示 data-testid 為 {string} 共 {int} 列")
    public void testIdCount(String testId, int count) {
        pending();
    }

    @And("畫面不存在 data-testid 為 {string}")
    public void testIdAbsent(String testId) {
        pending();
    }

    @And("畫面不應顯示 data-testid 為 {string}")
    public void testIdHidden(String testId) {
        pending();
    }

    @And("保單 {string} 的保單狀態代碼仍為 {string}，保單生效日期仍為 {string}")
    public void policyUnchanged(String policyNo, String statusCode, String effectiveDate) {
        pending();
    }

    @And("保單 {string} 的聯絡手機仍為 {string}，通訊地址仍為 {string}")
    public void contactUnchanged(String policyNo, String mobilePhone, String mailingAddress) {
        pending();
    }

    @And("資料表 {string} 沒有新增紀錄")
    public void tableHasNoNewRow(String tableId) {
        pending();
    }

    @And("資料表 {string} 的資料列維持查詢前內容")
    public void tableUnchanged(String tableId) {
        pending();
    }

    private void authenticate(String role) {
        var authorities = List.of(new SimpleGrantedAuthority(role));
        var authentication = new UsernamePasswordAuthenticationToken("officer01", "N/A", authorities);
        SecurityContextHolder.getContext().setAuthentication(authentication);
    }

    private void pending() {
        throw new PendingException();
    }
}
