export default {
  local: {
    // 本地环境接口地址。
    // 注意：这里之前拼成了 `locahost`，本地永远连不上；网关端口是 10010
    // （见 TJ_Project_Api/docker/nacos/gateway-service.yaml 的 server.port）。
    // 网关路由是 Path=/<服务名>/** + StripPrefix=1，所以 host 后面不带 /api，
    // 业务路径直接是 /course/v2/...、/learning/v2/... 这种。
    host: 'http://localhost:10010',
  },
  development: {
    // 开发环境接口请求
    // host: 'https://tjxt-dev.itheima.net/api',
    host: 'http://api.tianji.com',
    // 开发环境 cdn 路径
    cdn: '',
  },
  test: {
    // 测试环境接口地址
    host: 'https://tjxt-user-t.itheima.net/api',
    // 测试环境 cdn 路径
    cdn: '',
  },
  product: {
    // 正式环境接口地址
    host: 'https://tjxt-user-t.itheima.net/api',
    // 正式环境 cdn 路径
    cdn: '',
  },
}
