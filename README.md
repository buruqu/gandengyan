# 干瞪眼 · RiNG 咖啡厅

[打开游戏](https://buruqu.github.io/gandengyan/) · [玩法说明](https://buruqu.github.io/gandengyan/rules.html)

2～6 人的休闲牌桌。打开主菜单可以联机或进行人机练习。积分只用于本轮排名。

点「开始游戏」创建房间或加入朋友的牌桌。服务休眠后首次连接可能需要约一分钟。

等候区点「邀请」，局中点「管理」里的「邀请好友」，可复制入座或观战链接。好友房默认每手 30 秒，房主可调整或设为不限时。超时后自动托管，可随时接回。观战不占座位。持有链接或房号的人都可以尝试加入，请只分享给一起玩的朋友。不要上传隐私图片。

## 运行

GitHub Pages 从 main 分支的 docs 目录发布。房间服务使用 Node.js 22，依赖 Node 内置模块。服务端维护手牌、轮次、积分和聊天，单实例运行。重启服务会清空房间，请在牌局结束后更新。

[使用 Render 免费实例创建房间服务](https://render.com/deploy?repo=https://github.com/buruqu/gandengyan)

启动后检查服务的 /healthz，返回 `{"ok":true}` 表示就绪。将实际 HTTPS 服务地址写入 docs/index.html 的 ring-service 配置。若使用自己的 Pages 站点，请同步更新 ALLOWED_ORIGIN，仅填写协议和主机名。页面地址和分享链接都不接受自定义服务器参数。

此仓库仅用于发布游戏。素材版权归各自权利人所有。
