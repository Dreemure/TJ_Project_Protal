import postcssImport from "postcss-import";
import postcssPxtorem from "postcss-pxtorem";
import autoprefixer from "autoprefixer";

export default {
  plugins: [
    // 1. 合并 @import 引入的 CSS 文件（必须放在最前面）
    postcssImport(),

    // 2. 将 px 转换为 rem（移动端适配常用）
    postcssPxtorem({
      rootValue: 16, // 基准值，通常与项目设计稿一致（例如 16px = 1rem）
      propList: ["*"], // 所有属性都转换，也可指定如 ['font', 'margin']
      exclude: /node_modules/i, // 不转换 node_modules 中的第三方样式
    }),

    // 3. 自动添加浏览器前缀（必须放在最后）
    autoprefixer({
      overrideBrowserslist: ["> 1%", "last 2 versions", "not dead"],
    }),
  ],
};
