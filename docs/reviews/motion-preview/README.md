# Motion preview (branch `motion-preview`, not merged)
# 动效预览（分支 `motion-preview`，未合并）

Theme: on-chain tracing and a guard on watch. Follows the frontend-design skill: one orchestrated moment, all other motion answers the person's action, and everything switches off under "reduce motion".
主题：链上追踪 + 守卫值守。遵循 frontend-design skill：只有一个编排好的瞬间，其余动效都是对用户操作的回应，系统开启"减少动态效果"时全部关闭。

| # | Where 位置 | What moves 动什么 | When 何时 |
|---|---|---|---|
| 1 | Below the scenario bar 场景条下方 | Dark trace console: Wallet → Balances → Prices → Routes → Policy → Brief; a packet travels the dashed route and each node pings as it passes. 深色追踪台：一个数据包沿虚线路径移动，经过的节点亮起。 | While a patrol runs 巡检进行中 |
| 1b | Header shield 顶部盾牌 | A light beam sweeps down inside the shield. 盾牌内一道光扫描而下。 | While a patrol runs 巡检进行中 |
| 2 | Coverage bar 覆盖条 | A scan line crosses the bar and reveals it; the payment marker drops in; the verdict badge is stamped last (≈1.5 s total). 扫描线横扫揭示覆盖条，付款标记落下，最后盖上结论徽章（约 1.5 秒）。 | A report arrives, or Before / Liquidity shock is switched 报告到达或切换场景 |
| 3 | How we know → Patrol log 巡检记录 | Steps chain in one by one; the connector line draws down; each number pulses once. 步骤依次接入，连接线向下延伸，序号脉冲一次。 | Opening the tab 打开该页时 |
| 4 | Source dialog 来源弹窗 | Short rise-in (180 ms). 轻微上浮出现。 | Clicking an underlined number 点击下划线数字 |

The trace nodes show the path a patrol checks. They loop while waiting and do not claim which step is done.
追踪节点表示巡检会检查的路径，等待期间循环播放，不代表某一步已经完成。

Checked: desktop and 390 px phone; reduced motion leaves 0 running animations; tests 79/79; build OK.
已验证：桌面与 390px 手机；减少动态效果时动画数为 0；测试 79/79；构建通过。

To merge 合并: `git checkout main && git merge motion-preview && git push`. To drop 放弃: delete the branch.
