// types/payment.ts

export interface OrderInfo {
  orderId: number
  payAmount: number      // 应付金额，单位：分
  payOutTime: string     // 支付超时时间
  status: number         // 订单状态
}

export interface PayMethod {
  id: number
  name: string           // 支付方式名，如"微信支付"
  channelIcon: string    // 图标 URL
  channelCode: string    // 渠道编码，如 wechat / alipay
}

export interface PayResult {
  qrCodeUrl: string
  orderId: number
  payMethodId: number
}
