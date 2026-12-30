import { chromium } from 'playwright-core'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { course, ids } from '../src/course'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH ?? '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1330, height: 850 }, offline: true })
  const errors: string[] = []
  page.setDefaultTimeout(15000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (c) => {
    if (c.type() === 'error') errors.push(c.text())
  })
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  // Managed Chrome may disallow file URLs. Supply one document in memory
  // and block all network requests, including requests for separate assets.
  const body = await readFile(new URL('../offline/index.html', import.meta.url))
  await page.route('http://localhost/poselab.html', (route) =>
    route.fulfill({ body, contentType: 'text/html; charset=utf-8' }),
  )
  await page.goto('http://localhost/poselab.html')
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
    await page.locator('nav a[href="#' + id + '"]').click()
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
      await page.locator('summary').click()
      assert((await page.locator('details .katex').count()) > 0)
    }
    await click('原理讲解')
    assert.equal(await page.locator('.article .katex').count(), 3)
    await click('随堂练习')
    await page.locator('.option').nth(course[id].quiz[2]).click()
    await page.locator('.correct').waitFor()
    assert.equal(await page.locator('.katex-error,.error').count(), 0)
    console.log('PASS ' + course[id].name)
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await click('切换课程目录')
  await page.locator('nav a[href="#fk"]').click()
  await page.locator('.matrix').waitFor()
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
