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

    beforeAll(() => {
      jest.spyOn(require('./elements/build-widget'), 'buildWidget').mockImplementation(() => widgetMock)
      createWidget('url', { container })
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
})
