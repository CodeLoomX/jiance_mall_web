# jiance Web

jiance 管理后台使用 Vue 3、TypeScript、Element Plus 和 Vite。

## 本地开发

启动 [jiance 后端](https://github.com/CodeLoomX/jiance_mall_backend)，再在 Web 项目根目录执行：

```powershell
npm ci
npm run dev
```

打开 Vite 输出的本地地址。开发环境通过 `/dev-api` 将 API 请求转发到 `http://localhost:8080`。

## 生产构建

```powershell
npm run build:prod
```

构建产物位于 `dist/`。部署时将 `/prod-api` 转发到后端服务。

## 开源许可

本项目基于 RuoYi-Vue3，沿用 [MIT 许可](LICENSE)。
