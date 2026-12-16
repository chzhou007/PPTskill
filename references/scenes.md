# 可回放的分镜与时间轴

同一对象跨场、可切换条件或多种渲染方式共用时间时，选此路径。普通单页可以沿用 [片段播放器](html.md)。两者各自接管时钟和导航，选一套即可。

## 内容与镜头分开

先写 JSON。用完整数据和最长标签测画面。一个可运行的最小分镜如下。

```json
{
  "title": "退款核对",
  "thesis": "申请缺少地区，不能确定适用条款。",
  "scenes": [{
    "id": "refund", "act": "查找依据", "title": "核对条款",
    "view": "inspect", "claim": "订单地区决定适用条款。",
    "source": "虚构流程示意", "retainLocal": true,
    "beats": [{
      "object": "申请 R17", "action": "从订单中定位地区字段",
      "motion": "Focus", "ms": 1200, "result": "地区缺失，暂停判定",
      "notes": "请业务人员补录订单地区，再查生效条款。"
    }]
  }]
}
```

- 整场写一个论点。每场用 id 标明身份，act 归段，claim 写判断，source 标注证据、假设或演示范围。view 是自编渲染函数的键名，不限定布局。将题目、样本、决策条件等数据放在对应层，按稳定的业务标识引用它们。
- 每拍标明对象、动作、结果、讲稿。motion 取主动作 Reveal、Aggregate、Transform、Focus、Compare、Scale，或 Static。ms 为非负整数，仅表示视觉运动时间，静态为 0。相邻拍要能解释中间状态。若一次移动会暗示未掌握的逐项对应关系，先收回到可信的汇总，再展开下一种分类。
- 保存成 JSON，或转义 `<` 为 `\u003c` 后嵌入 HTML 的 `<script type="application/json" id="story">`。用 `python scripts/check_story.py 成品.html` 检查结构，同一命令可检查独立 JSON。脚本不执行文档代码，不校对业务真实性。
- 多个方案使用同一事实源。区分案例与总体、目标与实绩、需要的证据与已经取得的证据。交互试验先写可证明的条件表，测试全开、单独撤下、组合缺项、复位。结论由输入计算，推演结果须当场标清。

## 离线装配

自编 HTML 舞台中写入一次 `<script type="application/json" id="story">__DATA__</script>` 和一次 `<script>__TIMELINE__</script>`。把 CSS 和渲染代码分别放在 `<style>__STYLE__</style>` 与 `<script>__RENDER__</script>`。在技能目录运行下列命令，可按相同方式增加自定义大写占位符。

```sh
python scripts/compile_story.py story.json stage.html --asset STYLE=look.css --asset RENDER=render.js -o show.html
python scripts/check_story.py show.html
```

编译器校验分镜、转义 JSON 并原样嵌入本地文本资产。只使用可信的模板和代码。引用第三方库时保留许可证，避免远程请求。外部不可信内容只进数据层，显示为纯文本。需要在舞台实现的导航、讲稿、交互、导出和离线校验依次按下文与 [放映测试](html.md) 检查。

## 驱动与渲染

将 [timeline.js](../assets/timeline.js) 源码内联在业务脚本之前。此模块只管时间和动作次序，DOM、SVG、Canvas、WebGL 可由同一个 paint 驱动。示例假定文档已包含 story、answer、forward 三个元素。

```js
const data = JSON.parse(document.getElementById('story').textContent)
const views = {
  inspect({beat,p}) {
    const answer = document.getElementById('answer')
    answer.textContent = p < 0.8 ? beat.object : beat.object + ' · ' + beat.result
  }
}
const timeline = createTimeline(data.scenes, frame => views[frame.scene.view](frame))
document.getElementById('forward').onclick = timeline.next
timeline.go(0)
```

第三个参数可传更新导航的函数，第四个可指定减少动态。帧含 i、j、scene、beat、local、p、ms、duration、paused、still、reduced，索引从 0 起。按 p ∈ [0,1] 求画面。不要按渲染帧数累计位移。保持输入元素与正在点击的控件稳定。高负载场景先预热几何，坐标按投影实时换算。

| 接口 | 用途 |
|---|---|
| go(i,j,instant,options) | 进入第 i 场第 j 拍，默认首拍。instant 为真直接落稳，options 是本次局部选择 |
| next() / prev() / finish() | 未完成时先落稳，完成再前进。回退到上拍终态。finish 只完成本拍 |
| seek(0.5) / pause(false) | 定位至中点并暂停，随后继续。拖动时以帧回调同步进度 |
| choose(options,ms) | 以新条件重演本拍。场景 retainLocal 为真时相邻拍保留条件，换场或重播重置 |
| replay() / still(true) / setReduced(true) | 重演本场、按场跳至末拍、从下一次切换起逐拍瞬达。末拍无法覆盖关键证据时选逐拍瞬达 |
| state() / draw() / destroy() | 读取状态、按原时刻重画、释放动画帧。另行清理自建监听器和图形资源 |

## 交付检查

每场摘取初态、途中、终态。同一节拍反复定位应复现相同事实。检查镜头推拉时标题净空、标签与引线、慢机器首帧、讲稿关闭后暂停状态。WebGL 失败时使用相应关键帧或等价简图，保留结论与依据。打印用独立容器重绘必要的各拍，栅格化三维画布，移除交互说明，打印后还原时间和选择。逐项完成 [六维复核与硬门槛](cinematic.md)。
