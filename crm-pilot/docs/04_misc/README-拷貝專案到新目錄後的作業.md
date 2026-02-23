# 專案初始化說明

當您將此專案拷貝到新目錄時，請按照以下步驟進行初始化：

## 初始化步驟

### 1. 切換到 Node.js 20 版本
在 terminal 和 Chat 都要執行:
```bash
nvm use 20
```

### 2. 清理舊的 node_modules 目錄
在 terminal 刪除以下目錄中的 `node_modules` 資料夾：
- 專案根目錄的 `node_modules`
- `frontend` 目錄的 `node_modules`

```bash
# 刪除根目錄的 node_modules
rm -rf node_modules

# 刪除 frontend 目錄的 node_modules
rm -rf frontend/node_modules
```

### 3. 重新安裝依賴套件
在 terminal 分別在根目錄和 frontend 目錄執行 npm install：

```bash
# 在根目錄執行
npm install

# 在 frontend 目錄執行
cd frontend
npm install
```

## 注意事項
- 確保您的系統已安裝 nvm (Node Version Manager)
- 確保您有 Node.js 20 版本可用
- 如果遇到權限問題，可能需要使用 `sudo` 執行相關命令 

### 4. 啟動專案

- 在 backend 目錄, 確認 spring boot 的程式和測試程式沒問題:

```bash
mvn clean compile
mvn test
```

- 在 terminal 啟動前後端程式:

```bash
npm run dev:localh2
```

### 5. 開啟網頁

專案網頁:
http://localhost:5173/
帳號: admin
密碼: password


Swagger UI 網頁:
http://localhost:8080/swagger-ui/index.html
執行 /api/vi/auth/login
帳號: admin
密碼: password
複製 Response body 裡的 token 的值
在 Swagger UI 網頁在右上角, 按 Authorize 按鈕
把複製的 token 貼到 value, 按 Authorize, 按 Close, 完成登入


h2 DB 網頁:
http://localhost:8080/h2-console
Driver Class: org.h2.Driver
JDBC URL: jdbc:h2:mem:salesdb
User Name: sa
Password: 空白, 就是空白, 不要輸入空白


camunda 網頁:
http://localhost:8080/camunda/app/cockpit/
帳號: admin
密碼: admin


---

# 產生 GUIDE 後, 把 GUIDE 拉到聊天區, 寫 prompt:
```
完成這份文件的全部程式
```

# 完成程式後, 要人工做完整測試, 測試中有問題, 請 AI 修正
- 在 backend 目錄, 確認 spring boot 的程式和測試程式沒問題:

```bash
mvn clean compile
mvn test
```

- 在專案根目錄, 執行後端和前端程式:
```
npm run dev:localh2
```


# 程式修正完畢, 要產生新的 SPEC, GUIDE

# 用新的 GUIDE 產生前後端的測試報告




