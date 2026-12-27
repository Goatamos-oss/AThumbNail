# AThumbNail 社区邮箱登录

站点管理员需要一套可以发送事务邮件的 SMTP 凭据、发件地址、主机和端口。支持 465 端口的直接 TLS 和 587 端口的 STARTTLS。用户只需能收信，无需开通 SMTP。未配置时网页继续显示原有的 GitHub 登录。

## 启用

1. **升级社区服务**　在已安装社区服务的 Linux 主机上，通过独立的管理员会话进入已核验、仅管理员可写的升级目录。保留 `community/` 与 `tools/` 的相对位置。先备份社区数据库及凭据。在本机代码目录执行预检，确认没有未知模块或路由后执行安装。正式站的受限网页发布密钥无权完成此操作。

   ```sh
   sudo /usr/bin/python3 -IB tools/upgrade-community.py
   sudo /usr/bin/python3 -IB tools/upgrade-community.py --install
   ```

2. **准备发信配置**　在服务器私有终端执行下方命令。依次填写 SMTP 主机、端口、发件邮箱、登录名和发信服务提供的授权码。工具不发信，首次运行生成独立随机密钥，写入 `/etc/athumbnail/ath-email.json`。已存在时会停止。把文件备份到私有凭据库，勿放到网站、代码仓库、聊天或发布包。

   ```sh
   sudo /usr/bin/python3 -IB tools/prepare-email.py
   ```

3. **加载凭据**　执行 `sudo systemctl edit athumbnail-community.service`，在现有配置中补充下面两行。使用支持 [LoadCredential](https://www.freedesktop.org/software/systemd/man/latest/systemd.exec.html#Credentials) 的 systemd。服务读取专属凭据文件，网页端不会接触 SMTP 授权码。

   ```ini
   [Service]
   LoadCredential=ath-email.json:/etc/athumbnail/ath-email.json
   ```

   ```sh
   sudo systemctl daemon-reload
   sudo systemctl restart athumbnail-community.service
   sudo curl -fsS --unix-socket /run/athumbnail-community.sock http://localhost/session
   ```

4. **发布并核验**　确认匿名响应包含 `emailDomains` 和原有的 `configured: true`。前者表示配置已加载，后者表示 GitHub 已配置。按[站点发布流程](RELEASE.md#发布和验证)更新网页。用自己的测试邮箱从[投稿页](https://amosgame.com/athumbnail/community/#submit)收码并登录，检查是否回到投稿表单。退出后用相同邮箱再登录，核对个人主页不变。另用原 GitHub 账号检查旧稿件。验证时不要公开投稿。

## 日常维护

- **更换授权码**　用 `sudoedit /etc/athumbnail/ath-email.json` 更新 `password` 等 SMTP 字段，保留 `key` 不变，重启社区服务。数据库仅用带密钥的摘要匹配邮箱。密钥不符时自动关闭邮箱入口，需恢复原密钥。丢失原密钥会导致邮箱账号无法匹配。
- **暂停发信**　将配置文件中的 `enabled` 改为 `false` 后重启社区服务。保留文件、密钥和数据，现有会话及 GitHub 登录继续可用。要移除凭据文件，先撤掉上面的 `LoadCredential` 行并重载 systemd 配置。
- **可用邮箱**　默认支持 qq.com、163.com、126.com、foxmail.com、yeah.net、sina.com、139.com、189.cn、outlook.com、hotmail.com。可在配置中加入 `"domains": ["qq.com", "163.com", "126.com"]` 替换列表，重启后生效。移除某个域名会影响该域名的老用户。邮件地址统一转为小写，不接受加号标签。邮箱登录和 GitHub 登录各自独立。
- **发送失败**　检查发件地址是否获准使用、授权码、TLS 端口、主机的出站连接和邮件服务配额。检查社区 API 路由是否仍有 `proxy_pass_request_headers off` 和 `proxy_set_header X-Ath-Client $remote_addr`。缺少可信连接地址时拒绝发信和新注册。若使用 CDN，须先在 Nginx 侧核实可信上游和真实地址解析，避免将用户都计入同一出口。

## 默认限额

| 范围 | 滚动窗口内的上限 |
| --- | --- |
| 单邮箱发信 | 60 秒 1 次，1 小时 5 次，24 小时 10 次 |
| 同一网络发信 | 10 分钟 12 次，1 小时 40 次 |
| 全站发信 | 1 小时 200 次，24 小时 1,000 次 |
| 同一网络新注册 | 1 小时 3 个，24 小时 8 个。邮箱功能开启时与 GitHub 的普通新注册共用 |
| 单个验证码 | 6 位数字，5 分钟内有效，最多输错 5 次。重发、成功验证后旧码失效 |

网络按 IPv4 地址或 IPv6 /64 前缀统计，限流记录只保存摘要和时间。过期记录在后续发信或注册时清理。登录已有账号不消耗新注册额度，发信限额仍然有效。多个邮箱和网络仍可能对应同一人。社区保留投稿审核、评论限流和举报处理。
