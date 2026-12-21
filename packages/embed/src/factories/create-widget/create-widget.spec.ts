import { createWidget } from './create-widget'

// each createWidget call gets a unique embed id, because message listeners are never removed from window
let mockEmbedIdCounter = 0
jest.mock('../../utils/create-iframe/generate-embed-id', () => ({
  generateEmbedId: () => `embed-id-${++mockEmbedIdCounter}`,
}))

jest.useFakeTimers()

describe('create-widget', () => {
  describe('#createWidget', () => {
    const container = document.createElement('div')
    const containerAppendMock = jest.spyOn(container, 'append')
    const widgetMock = document.createElement('div')

    let buildWidgetSpy: jest.SpyInstance

    beforeAll(() => {
      buildWidgetSpy = jest
        .spyOn(require('./elements/build-widget'), 'buildWidget')
        .mockImplementation(() => widgetMock)
      createWidget('url', { container })
    })

    afterAll(() => {
      buildWidgetSpy.mockRestore()
    })

    it('should append widget to the container', () => {
      expect(containerAppendMock).toHaveBeenCalledTimes(1)
      expect(containerAppendMock).toHaveBeenCalledWith(widgetMock)
    })

    it('should render widget in container', () => {
      expect(widgetMock.parentNode).toBe(container)
    })
  })

  describe('scroll into view on question change', () => {
    const scrollIntoViewMock = jest.fn()
    let currentContainer: HTMLElement

    const setContainerRect = (top: number, bottom: number) => {
      jest.spyOn(currentContainer, 'getBoundingClientRect').mockReturnValue({ top, bottom } as DOMRect)
    }

    const postQuestionChanged = async (embedId: string) => {
      window.postMessage({ type: 'form-screen-changed', embedId }, '*')
      await new Promise((resolve) => setTimeout(resolve))
    }

    beforeEach(() => {
      // jsdom delivers postMessage through a real timer
      jest.useRealTimers()
      scrollIntoViewMock.mockClear()
      currentContainer = document.createElement('div')
      // jsdom does not implement scrollIntoView
      currentContainer.scrollIntoView = scrollIntoViewMock
    })

    afterEach(() => {
      jest.useFakeTimers()
    })

    it('should scroll the container top into view when it is above the viewport and still visible', async () => {
      createWidget('url', { container: currentContainer, autoResize: true })
      setContainerRect(-100, 500)

      await postQuestionChanged(`embed-id-${mockEmbedIdCounter}`)

      expect(scrollIntoViewMock).toHaveBeenCalledTimes(1)
      expect(scrollIntoViewMock).toHaveBeenCalledWith({ block: 'start', behavior: 'smooth' })
    })

    it('should not scroll when the container top is inside the viewport', async () => {
      createWidget('url', { container: currentContainer, autoResize: true })
      setContainerRect(0, 500)

      await postQuestionChanged(`embed-id-${mockEmbedIdCounter}`)

      expect(scrollIntoViewMock).not.toHaveBeenCalled()
    })

    it('should not scroll when the container is completely above the viewport', async () => {
      createWidget('url', { container: currentContainer, autoResize: true })
      setContainerRect(-500, 0)

      await postQuestionChanged(`embed-id-${mockEmbedIdCounter}`)

      expect(scrollIntoViewMock).not.toHaveBeenCalled()
    })

    it('should not scroll when autoResize is off', async () => {
      createWidget('url', { container: currentContainer })
      setContainerRect(-100, 500)

      await postQuestionChanged(`embed-id-${mockEmbedIdCounter}`)

      expect(scrollIntoViewMock).not.toHaveBeenCalled()
    })

    it('should not scroll on a message from another embed', async () => {
      createWidget('url', { container: currentContainer, autoResize: true })
      setContainerRect(-100, 500)

      await postQuestionChanged('another-embed-id')

      expect(scrollIntoViewMock).not.toHaveBeenCalled()
    })
  })

  describe('full screen with autoResize', () => {
    const scrollIntoViewMock = jest.fn()
    let currentContainer: HTMLElement
    const originalBodyOverflow = document.body.style.overflow

    const post = async (type: string, embedId: string, data: object = {}) => {
      window.postMessage({ type, embedId, ...data }, '*')
      await new Promise((resolve) => setTimeout(resolve))
    }

    beforeEach(() => {
      // jsdom delivers postMessage through a real timer
      jest.useRealTimers()
      scrollIntoViewMock.mockClear()
      currentContainer = document.createElement('div')
      currentContainer.scrollIntoView = scrollIntoViewMock
    })

    afterEach(() => {
      jest.useFakeTimers()
      document.body.style.overflow = originalBodyOverflow
    })

    it('should keep the container at 100% height on form-height-changed', async () => {
      createWidget('url', { container: currentContainer, fullScreen: true, autoResize: true })

      await post('form-height-changed', `embed-id-${mockEmbedIdCounter}`, { height: 400 })

      expect(currentContainer.style.height).toBe('100%')
    })

    it('should not add the auto resize param to the iframe src', () => {
      createWidget('url', { container: currentContainer, fullScreen: true, autoResize: true })

      const iframe = currentContainer.querySelector('iframe') as HTMLIFrameElement
      expect(iframe.src).not.toContain('typeform-embed-auto-resize')
    })

    it('should not scroll into view on question change', async () => {
      createWidget('url', { container: currentContainer, fullScreen: true, autoResize: true })
      jest.spyOn(currentContainer, 'getBoundingClientRect').mockReturnValue({ top: -100, bottom: 500 } as DOMRect)

      await post('form-screen-changed', `embed-id-${mockEmbedIdCounter}`)

      expect(scrollIntoViewMock).not.toHaveBeenCalled()
    })

    it('should still resize the container in pixels when not full screen', async () => {
      createWidget('url', { container: currentContainer, autoResize: true })

      await post('form-height-changed', `embed-id-${mockEmbedIdCounter}`, { height: 400 })

      expect(currentContainer.style.height).toBe('400px')
    })
  })

  describe('mobile full screen modal mode', () => {
    let currentContainer: HTMLElement

    // jsdom may reject `dvh` and keep the `100vh` fallback, browsers with support keep `100dvh`
    const viewportHeights = ['100vh', '100dvh']

    const getIframe = () => currentContainer.querySelector('iframe') as HTMLIFrameElement

    beforeEach(() => {
      currentContainer = document.createElement('div')
      currentContainer.style.height = 'auto'
    })

    it('should use the viewport height and no auto resize param when autoResize is requested', () => {
      createWidget('url', { container: currentContainer, forceTouch: true, autoResize: true })

      expect(viewportHeights).toContain(currentContainer.style.height)
      expect(getIframe().src).not.toContain('typeform-embed-auto-resize')
      expect(getIframe().src).toContain('add-placeholder-ws=true')
    })

    it('should not change the container height with inlineOnMobile', () => {
      createWidget('url', { container: currentContainer, forceTouch: true, autoResize: true, inlineOnMobile: true })

      expect(currentContainer.style.height).toBe('auto')
      expect(getIframe().src).toContain('typeform-embed-auto-resize')
    })

    it('should not change the container height without autoResize', () => {
      createWidget('url', { container: currentContainer, forceTouch: true })

      expect(currentContainer.style.height).toBe('auto')
    })

    it('should restore the viewport height when the modal is closed', () => {
      createWidget('url', { container: currentContainer, forceTouch: true, autoResize: true })
      const heightBeforeClose = currentContainer.style.height
      currentContainer.style.height = '50px'

      const closeButton = currentContainer.querySelector('.tf-v1-widget-close') as HTMLButtonElement
      closeButton.click()

      expect(currentContainer.style.height).toBe(heightBeforeClose)
      expect(viewportHeights).toContain(currentContainer.style.height)
    })
  })
})
