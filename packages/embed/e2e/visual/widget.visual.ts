import { startWidgetOnMobile } from '../support'
import { test, mobileOptions } from './support'

test.describe('Embed Widget', () => {
  test('Basic Embed Widget - Desktop', async ({ page, track }) => {
    await page.goto('/widget-js.html')
    // The form's first question needs about 620px. In the demo's 400px frame the renderer scrolls it, and then
    // sometimes adds 56px of top padding for good (a sticky header measured while it animates out), so the
    // question rests 56px lower on about 1 run in 10.
    await page.addStyleTag({ content: '#wrapper { height: 700px; }' })
    await page.getByTestId('iframe').waitFor()
    await track(page, 'Basic Embed Widget - Desktop')
  })

  test.describe('Mobile', () => {
    test.use(mobileOptions)

    test('Basic Embed Widget - Mobile fullscreen view', async ({ page, track }) => {
      await page.goto('/widget-js.html')
      await startWidgetOnMobile(page)
      await track(page, 'Basic Embed Widget - Mobile fullscreen view')
    })

    test('Basic Embed Widget - Mobile inline view', async ({ page, track }) => {
      await page.goto('/widget-inline.html')
      await page.getByTestId('iframe').waitFor()
      await track(page, 'Basic Embed Widget - Mobile inline view')
    })
  })
})
