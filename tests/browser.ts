import { chromium } from 'playwright-core'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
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
  await click('标记本节完成')
  await page.reload()
  await click('学习笔记')
  assert.equal(await page.locator('textarea').inputValue(), 'FK learning note')
  await click('关闭')
  await page.getByText('已完成本节').waitFor()
  console.log('PASS live FK, playback, fullscreen, layer toggle and local storage')
  for (const id of ids) {
    await navigate(id)
    await page
      .getByRole('heading', { name: course[id].name + ' ' + course[id].en })
      .or(page.locator('h1').filter({ hasText: course[id].en }))
      .first()
      .waitFor()
    assert.equal(await page.locator('.legend').count(), course[id].params.length)
    await page.locator('.results .katex').first().waitFor()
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
    await click('原理讲解')
    assert.equal(await page.locator('.article .katex').count(), 3)
    await click('随堂练习')
    await page.locator('.option').nth(course[id].quiz[2]).click()
    await page.locator('.correct').waitFor()
    assert.equal(await page.locator('.katex-error,.error').count(), 0)
    await click('应用与验收')
    assert.equal(await page.locator('.practice a').count(), 2)
    console.log('PASS ' + course[id].name)
  }
  await page.locator('nav a[href="#plan"]').click()
  await page.locator('.weekTabs button').last().click()
  assert.equal(await page.locator('.weekTabs button').count(), 8)
  await page.locator('.quickLinks [href="#placement"]').waitFor()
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
  console.log('PASS overview, reading, notebook, search and weekly plan')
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
  console.log('PASS mobile layout and offline rendering')
} finally {
  await browser.close()
}
