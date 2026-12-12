# jiance Web

jiance 管理后台使用 Vue 3、TypeScript、Element Plus 和 Vite。

## 业务开发

页面、请求和类型分别放在 `src/views/<业务名>/`、`src/api/<业务名>/`、`src/types/api/<业务名>/`。例如课程管理统一使用 `course`，菜单组件路径填写 `course/index`。

三端功能分工和接口示例见后端仓库的[开发指南](https://github.com/CodeLoomX/jiance_mall_backend/blob/master/doc/开发指南.md)。本地路径为 `../jiance_mall_backend/doc/开发指南.md`。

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
