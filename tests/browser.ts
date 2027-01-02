import { chromium } from 'playwright-core'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { isFoundation } from '../src/experiments/foundations'
import { studies } from '../src/curriculum/studies'
import { course, ids } from '../src/curriculum'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH ?? '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
})
try {
  const page = await browser.newPage({
    viewport: { width: 1330, height: 850 },
    offline: true,
    deviceScaleFactor: 0.8,
  })
  const errors: string[] = []
  page.setDefaultTimeout(60000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (c) => {
    if (c.type() === 'error') errors.push(c.text())
  })
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  // Managed Chrome may disallow file URLs. Supply one document in memory
  // and block all network requests, including requests for separate assets.
  const body = await readFile(new URL('../offline/index.html', import.meta.url))
  await page.route('http://localhost/embodied-lab.html', (route) =>
    route.fulfill({ body, contentType: 'text/html; charset=utf-8' }),
  )
  await page.goto('http://localhost/embodied-lab.html#fk')
  async function navigate(id: keyof typeof course) {
    const link = page.locator('nav a[href="#' + id + '"]')
    if (!(await link.count())) await page.locator('nav .chapterTitle').nth(course[id].group).click()
    await link.click()
  }
  async function checkMatrices() {
    await page.locator('summary').click()
    const svg = page.locator('details[open] .katex svg')
    await svg.first().waitFor({ state: 'attached' })
    const transforms = await svg.evaluateAll((els) => els.map((el) => getComputedStyle(el).transform))
    assert(transforms.length >= 2 && transforms.every((t) => t === 'none'), JSON.stringify(transforms))
    const unclipped = await page
      .locator('details .math')
      .evaluateAll((els) =>
        els.every(
          (el) =>
            el.querySelector('.katex-display')!.getBoundingClientRect().left >=
            el.getBoundingClientRect().left - 1,
        ),
      )
    assert(unclipped)
  }
  await page.locator('.gizmo').waitFor({ state: 'attached' })
  const angle = page.getByLabel('基座旋转数值')
  const before = await page.locator('.readings').textContent()
  await angle.fill('125')
  await angle.press('Enter')
  assert.notEqual(await page.locator('.readings').textContent(), before)
  await click('重置')
  assert.equal(await page.locator('.readings').textContent(), before)
  await click('播放演示')
  await page.waitForFunction(() => document.querySelector('input')?.value !== '30')
  await click('暂停演示')
  await click('复位视角')
  await click('全屏视图')
  await page.keyboard.press('Escape')
  await page.locator('.scene:not(.full)').waitFor()
  await click('图层设置')
  await click('场景标注')
  await page.waitForFunction(() => !document.querySelector('.viewport svg rect'))
  await click('场景标注')
  await click('图层设置')
  await click('学习笔记')
  await page.locator('textarea').fill('FK learning note')
  await click('关闭')
  assert.equal(await page.getByText(/学习计划|学习进度|标记本节完成|学习验收/).count(), 0)
  await page.reload()
  await click('学习笔记')
  assert.equal(await page.locator('textarea').inputValue(), 'FK learning note')
  await click('关闭')

  console.log('PASS live FK, playback, fullscreen, layer toggle and local storage')
  let diagramCount = 0,
    illustrated = 0
  for (const id of ids) {
    await navigate(id)
    await page
      .getByRole('heading', { name: course[id].name + ' ' + course[id].en })
      .or(page.locator('h1').filter({ hasText: course[id].en }))
      .first()
      .waitFor()
    assert.equal(await page.locator('.legend').count(), course[id].params.length)
    await page.locator('.results .katex').first().waitFor()
    if (id === 'calibration') {
      const lab = page.locator('.heLab')
      const stages = lab.locator('.heStages button')
      const scores = lab.locator('.heStats')
      await page.waitForFunction(
        () => document.querySelector<HTMLImageElement>('.heThumb img')?.naturalWidth === 640,
      )
      assert.match(await scores.innerText(), /2\.038 mm/)
      await click('眼在手外')
      assert.match(await scores.innerText(), /1\.917 mm/)
      await click('学习笔记')
      await click('插入当前参数与结果')
      assert.match(await page.locator('textarea').inputValue(), /眼在手外[\s\S]*1\.917 mm/)
      await page.locator('textarea').fill('')
      await click('关闭')
      await lab.locator('.viewport svg').getByText('固定相机').waitFor({ state: 'attached' })
      await page.getByLabel('查看采集帧').press('ArrowRight')
      assert.match(await lab.locator('.heScrub').innerText(), /第 2/)
      await click('查看本帧角点')
      await lab.locator('.heImage image').waitFor({ state: 'attached' })
      await lab.locator('.heImage').click({ position: { x: 10, y: 10 } })
      assert.doesNotMatch(await lab.locator('.heIndex').innerText(), /点 10 /)
      await click('整数基线')
      await stages.nth(2).click()
      assert.equal(await lab.locator('.heImage line').count(), 35)
      await stages.last().click()
      await click('输入 F')
      assert.match(await lab.locator('.heSolution').innerText(), /手腕 ← 基座/)
      await click('理想无噪声')
      assert.match(await scores.innerText(), /0\.000 mm/)
      await click('加入测量噪声')
      await click('单轴旋转')
      assert.match(await lab.locator('.heWarn').last().innerText(), /不可观/)
      await click('纯平移')
      assert.match(await scores.innerText(), /—/)
      await click('恢复默认')
      await click('精度分析')
      await page.locator('.heFactors button').nth(1).click()
      await click('载入 24 帧')
      assert.equal(await lab.getByRole('slider', { name: '采集帧数' }).inputValue(), '24')
      await click('恢复默认')
      await click('应用案例')
      const tabs = page.locator('.captureTabs button')
      assert.equal(await tabs.count(), 4)
      await tabs.nth(0).click()
      const before = await page.locator('.boardPhoto').textContent()
      await page.locator('.calPresets button').first().click()
      assert.equal(await page.locator('.boardPhoto').textContent(), before)
      await tabs.nth(1).click()
      assert.notEqual(await page.locator('.boardPhoto').textContent(), before)
      await tabs.nth(2).click()
      assert.match(await page.locator('.captureInfo').innerText(), /0.00 mm/)
      await tabs.nth(3).click()
      await click('偏移多估 10 mm')
      assert.match(await page.locator('.captureInfo').innerText(), /11.18 mm.*0.00°/)
      await page.locator('.viewport svg').getByText('XB', { exact: true }).waitFor({ state: 'attached' })
      await click('播放演示')
      await page.waitForFunction(
        () => document.querySelector<HTMLInputElement>('#range2')?.value !== '68',
      )
      await click('暂停演示')
      assert.equal(await page.locator('#range0').inputValue(), '85')
      assert.equal(await page.locator('#range1').inputValue(), '20')
      await click('重置')
    }
    if (id === 'depth') {
      const sensor = page.locator('.sensor svg.sampling')
      await sensor.click({ position: { x: 14, y: 18 } })
      assert.notEqual(await page.getByLabel('像素 u数值').inputValue(), '230')
    }
    if (await page.locator('details').count()) {
      if (id === 'fk') {
        await checkMatrices()
        for (const button of await page.locator('.stepTabs button').all()) {
          await button.click()
          assert.equal(await page.locator('details .math').count(), 2)
        }
      } else await checkMatrices()
      assert((await page.locator('details .katex').count()) > 0)
    }
    if (id === 'feedback') {
      const key = page.locator('.plotKeys button').first()
      await key.click()
      assert.equal(await key.getAttribute('aria-pressed'), 'false')
      await page.locator('.curve').press('ArrowRight')
      assert.equal(await page.locator('.curve').getAttribute('aria-valuenow'), '65')
    }
    if (id === 'astar') {
      await page.locator('.routeGrid').click({ position: { x: 50, y: 45 } })
      assert.equal(await page.getByLabel('墙体所在列数值').inputValue(), '8')
    }
    await click('原理推导')
    if (id === 'calibration') {
      assert.equal(await page.locator('.derivation .step').count(), 9)
      assert((await page.locator('.step .katex').count()) >= 18)
    } else if (isFoundation(id)) {
      assert.equal(await page.locator('.derivation .step').count(), 8)
      assert.equal(await page.locator('.step .katex').count(), 11)
    } else assert.equal(await page.locator('.step .katex').count(), 6)
    const diagrams = page.locator('.diagram')
    const count = await diagrams.count()
    diagramCount += count
    if (count) illustrated++
    for (const figure of await diagrams.all()) {
      const slider = figure.locator('input').first()
      const before = await slider.inputValue()
      await slider.press(before === (await slider.getAttribute('max')) ? 'ArrowLeft' : 'ArrowRight')
      assert.notEqual(await slider.inputValue(), before)
      const name = (await slider.getAttribute('aria-label'))!.replace('图解 · ', '')
      assert.equal(await page.locator('.controls').getByLabel(name, { exact: true }).count(), 1)
      assert.equal(
        await page.locator('.controls').getByLabel(name, { exact: true }).inputValue(),
        await slider.inputValue(),
      )
      assert(!/NaN|undefined|Infinity/.test(await figure.innerHTML()))
    }
    if (isFoundation(id)) {
      assert.equal(count, 1)
      await click('影响因素')
      const panel = page.locator('.studyPanel')
      assert.equal(await panel.locator('.studyMetrics button').count(), 4)
      await click('固定当前读数')
      await click(studies[id].presets[1][0])
      assert.equal(await panel.locator('.studyMetrics em').count(), 4)
      assert.equal(await panel.locator('.studyCompare').count(), 1)
      const axis = panel.getByLabel('扫描变量')
      await axis.selectOption({ index: 1 })
      await panel.locator('.studyMetrics button').nth(1).click()
      await panel.locator('.studyPlot svg').click({ position: { x: 120, y: 63 } })
      assert(!/NaN|undefined|Infinity/.test(await panel.innerHTML()))
      await click('载入对照')
      await click('恢复默认')
      if (id === 'fk') {
        await click('学习笔记')
        await click('插入当前参数与结果')
        assert.match(await page.locator('textarea').inputValue(), /python3 fk.py/)
        await click('关闭')
      }
    }
    if (id === 'calibration') {
      assert.equal(count, 3)
      await click('只看 XB')
      await page.getByText(/先用 B 从相机/).waitFor()
      await click('复现实验 B')
      assert.match(await diagrams.nth(2).innerText(), /11.18 mm/)
      assert.equal(await page.locator('.chainTabs button').count(), 6)
      for (const b of await page.locator('.chainTabs button').all()) {
        await b.click()
        assert.equal(await page.locator('.chainTabs + .formulas .katex').count(), 2)
        assert.doesNotMatch(await page.locator('details').innerText(), /\.\d{7}/)
      }
    }
    if (['vla', 'world', 'calibration'].includes(id)) {
      const before = await page.locator('#range0').inputValue()
      await page.locator('.toInterfaces').click()
      await page.waitForFunction(() => {
        const top = document.querySelector('.handoff')!.getBoundingClientRect().top
        return top >= 0 && top < 225
      })
      assert.equal(await page.locator('#range0').inputValue(), before)
      await click('WAM 联合预测')
      await page.locator('.contract a[href*="dreamzero0"]').waitFor()
      await click('腕部相机定位')
      await page.locator('.contract .katex').waitFor()
      await click('固定相机定位')
      assert.match(await page.locator('.contract').innerText(), /相机到基座/)
    }
    await click('应用案例')
    await page.locator('.option').nth(course[id].quiz[2]).click()
    await page.locator('.correct').waitFor()
    assert.equal(await page.locator('.katex-error,.error').count(), 0)
    await click('代码解读')
    assert((await page.locator('.sources a').count()) >= 3)
    assert((await page.locator('.dictionary dt').count()) >= 4)
    if (course[id].group >= 5) assert.equal(await page.locator('.context a').count(), 2)
    if (isFoundation(id)) {
      const download = page.waitForEvent('download')
      await page.getByText('下载完整实验', { exact: true }).click()
      const py = await download
      assert.equal(py.suggestedFilename(), id + '.py')
      const raw = await readFile(
        new URL('../examples/foundations/' + id + '.py', import.meta.url),
        'utf8',
      )
      assert.equal(await readFile(await py.path(), 'utf8'), raw)
      await py.delete()
      await click('完整脚本')
      assert.equal(await page.locator('.studyCode .codeBox').last().locator('code').textContent(), raw)
    }
    if (id === 'calibration') {
      const download = page.waitForEvent('download')
      await page.getByText('下载 OpenCV 脚本').click()
      const py = await download
      assert.equal(py.suggestedFilename(), 'handeye.py')
      assert.equal(
        await readFile(await py.path(), 'utf-8'),
        await readFile(new URL('../examples/handeye/handeye.py', import.meta.url), 'utf-8'),
      )
      await py.delete()
    }
    if (id === 'gradient') {
      const download = page.waitForEvent('download')
      await page.getByText('下载示例').click()
      const py = await download
      assert.equal(py.suggestedFilename(), 'gradient.py')
      assert.match(await readFile(await py.path(), 'utf-8'), /grad = k - 0.5/)
      await py.delete()
    }
    await click('载入实验 B')
    await page.locator('.caseInfo').waitFor()
    assert.equal(await page.locator('.switches button').nth(1).getAttribute('aria-pressed'), 'true')
    await click('切换实验 A')
    assert.equal(await page.locator('.switches button').first().getAttribute('aria-pressed'), 'true')
    console.log('PASS ' + course[id].name)
  }
  assert.equal(diagramCount, 21)
  assert.equal(illustrated, 19)
  console.log('PASS 21 linked diagrams and VLA/WAM interface comparisons')
  await page.locator('nav a[href="#intro"]').click()
  await page.getByText('超出容差 · 相差 64 mm').waitFor()
  await click('提前瞄准')
  await page.getByText('横向对齐 · 相差 0 mm').waitFor()
  for (const name of ['感知', '定位', '决策', '运动', '反馈']) {
    await click(name)
    assert((await page.locator('.loop .quickLinks a').count()) >= 2)
    assert.equal(await page.locator('.loop .katex').count(), 1)
  }
  await page.locator('nav a[href="#notation"]').click()
  await page.locator('.glossary input').fill('保持率')
  await page.locator('.glossary a[href="#world"]').waitFor()
  assert.equal(await page.locator('.glossary a[href="#fk"]').count(), 0)
  await page.locator('nav a[href="#resources"]').click()
  await page.locator('.references').first().waitFor()
  assert.equal(await page.locator('.references').count(), ids.length)
  await page.locator('nav a[href="#notebook"]').click()
  await page.getByText('FK learning note').waitFor()
  await page.locator('.saved').first().click()
  await click('学习笔记')
  await click('插入当前参数与结果')
  assert.match(await page.locator('textarea').inputValue(), /基座旋转 30°/)
  await click('关闭')
  await page.locator('nav a[href="#notebook"]').click()
  const saving = page.waitForEvent('download')
  await click('导出 Markdown')
  const file = await saving
  assert.match(await readFile(await file.path(), 'utf-8'), /末端位置/)
  await file.delete()
  await page.locator('nav a[href="#home"]').click()
  await page.locator('.tile').first().waitFor()
  assert.equal(await page.locator('.tile').count(), 8)
  await click('全部课程')
  assert.equal(await page.locator('.quickLinks a').count(), ids.length)
  await page.keyboard.press('/')
  await page.locator('.searchBox').fill('VLA')
  await page.locator('.matchList [href="#vla"]').click()
  await page.locator('.curve').waitFor()
  console.log('PASS overview, reading, notebook, search and math reference')
  await page.setViewportSize({ width: 390, height: 844 })
  await click('切换课程目录')
  await navigate('fk')
  await page.locator('.matrix').waitFor()
  await checkMatrices()
  const overflow = await page.evaluate(() =>
    [document.body, ...document.querySelectorAll('main,.content,.scene,.controls')].some(
      (el) => el.scrollWidth > el.clientWidth + 1,
    ),
  )
  assert(!overflow)
  assert.deepEqual(errors, [])
  for (const id of ids.filter(isFoundation)) {
    await page.goto('http://localhost/embodied-lab.html#' + id + '/factors')
    const panel = page.locator('[id="' + id + '/factors"]')
    await panel.waitFor()
    await page.evaluate(() => document.fonts.ready)
    assert((await panel.boundingBox())!.y < 155)
    const problems = await page
      .locator('.step .math,.studyPanel,.studyKnobs,.inPage,.studyControl,.studyMetrics button')
      .evaluateAll((els) =>
        els
          .filter((el) => el.clientWidth === 0 || el.scrollWidth > el.clientWidth + 1)
          .map((el) => el.className),
      )
    assert.deepEqual(problems, [], id + ' small screen: ' + problems)
    const slider = panel.locator('.studyKnobs input').first()
    const before = await slider.inputValue()
    await slider.press(before === (await slider.getAttribute('max')) ? 'ArrowLeft' : 'ArrowRight')
    assert.notEqual(await slider.inputValue(), before)
  }
  assert.deepEqual(errors, [])
  console.log('PASS mobile layout, all seven sensitivity studies and offline rendering')
} finally {
  await browser.close()
}
