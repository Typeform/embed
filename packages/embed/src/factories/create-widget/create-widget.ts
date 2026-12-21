import {
  createIframe,
  hasDom,
  isFullscreen,
  unmountElement,
  lazyInitialize,
  changeColorOpacity,
  invokeWithoutDefault,
} from '../../utils'
import {
  getFormHeightChangedHandler,
  getFormQuestionChangedHandler,
  getFormReadyHandler,
  getFormThemeHandler,
  getWelcomeScreenHiddenHandler,
} from '../../utils/create-iframe/get-form-event-handler'
import { EmbedWidget } from '../../base'

import { WidgetOptions } from './widget-options'
import { buildWidget } from './elements'
import { overrideFullScreenStyles } from './elements/override-full-screen-styles'

export type Widget = EmbedWidget

const buildCloseButton = () => {
  const closeButton = document.createElement('button')
  closeButton.className = 'tf-v1-widget-close tf-v1-close-icon'
  closeButton.innerHTML = '&times;'
  closeButton.ariaLabel = 'Close'
  return closeButton
}

export const createWidget = (formId: string, options: WidgetOptions): Widget => {
  if (!hasDom()) {
    return {
      refresh: () => {},
      focus: () => {},
      unmount: () => {},
    }
  }

  const { domain, ...widgetOptions } = options
  widgetOptions.inlineOnMobile = options.inlineOnMobile || options.fullScreen
  const scrollInitialState = document.body.style.overflow

  if (!widgetOptions.inlineOnMobile && (widgetOptions.forceTouch || isFullscreen())) {
    widgetOptions.displayAsFullScreenModal = true
    widgetOptions.forceTouch = true
    // the auto resize param breaks the thank you screen inside the full screen modal (TU-15878), so it stays off
    if (widgetOptions.autoResize) {
      widgetOptions.autoResize = false
      // without it a `height: auto` container collapses the placeholder iframe to 150px, so use the viewport height
      // (set before `originalHeight` is captured below, so closing the modal restores it). `100vh` is the fallback
      // for browsers that ignore the `100dvh` value
      options.container.style.height = '100vh'
      options.container.style.height = '100dvh'
    }
  }

  // a full screen widget must keep its 100% height, so the form must not resize the container
  if (widgetOptions.fullScreen) {
    widgetOptions.autoResize = false
  }

  const { embedId, iframe, refresh, focus } = createIframe('widget', { formId, domain, options: widgetOptions })
  const widget = buildWidget(iframe, widgetOptions.width, widgetOptions.height)

  if (widgetOptions.fullScreen) {
    overrideFullScreenStyles(options.container, iframe)
  }

  if (widgetOptions.autoResize) {
    const [minHeight, maxHeight] =
      typeof widgetOptions.autoResize === 'string'
        ? widgetOptions.autoResize.split(',').map((value) => parseInt(value))
        : []

    window.addEventListener(
      'message',
      getFormHeightChangedHandler(embedId, (data) => {
        let containerHeight = Math.max(data.height, minHeight || 0)
        if (maxHeight) {
          containerHeight = Math.min(containerHeight, maxHeight)
        }
        options.container.style.height = `${containerHeight}px`
      })
    )

    // The form scrolls itself inside the iframe, which is a no-op for the host page when the question is taller
    // than the viewport, so bring the widget top back into view when the question changes.
    const scrollContainerIntoView = () => {
      const { top, bottom } = options.container.getBoundingClientRect()
      if (top < 0 && bottom > 0) {
        options.container.scrollIntoView({ block: 'start', behavior: 'smooth' })
      }
    }
    window.addEventListener('message', getFormQuestionChangedHandler(embedId, scrollContainerIntoView))
  }

  if (widgetOptions.autoFocus) {
    window.addEventListener(
      'message',
      getFormReadyHandler(embedId, () => {
        setTimeout(() => {
          focus()
        }, 1000)
      })
    )
  }

  const appendWidget = () => options.container.append(widget)

  options.container.innerHTML = ''

  if (options.lazy) {
    lazyInitialize(options.container, appendWidget)
  } else {
    appendWidget()
  }

  if (widgetOptions.displayAsFullScreenModal) {
    let backgroundColor = ''
    const { container } = options
    const originalHeight = container.style.height
    const openPopup = () => {
      container.classList.add('tf-v1-widget-fullscreen')
      if (options.opacity !== undefined) {
        container.style.backgroundColor = backgroundColor
      }
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const onTheme = (data: any) => {
      backgroundColor = changeColorOpacity(data?.theme?.backgroundColor)
    }
    window.addEventListener('message', getWelcomeScreenHiddenHandler(embedId, openPopup))
    window.addEventListener('message', getFormThemeHandler(embedId, onTheme))
    const closeButton = buildCloseButton()

    const close = () => {
      container.style.height = originalHeight
      options.onClose?.()
      container.classList.remove('tf-v1-widget-fullscreen')
      container.style.backgroundColor = ''

      if (widgetOptions.fullScreen) {
        document.body.style.overflow = scrollInitialState
      }

      if (options.keepSession) {
        const overlay = document.createElement('div')
        overlay.className = 'tf-v1-widget-iframe-overlay'
        overlay.onclick = () => {
          container.classList.add('tf-v1-widget-fullscreen')
          unmountElement(overlay)
        }
        widget.append(overlay)
      } else {
        options.container.innerHTML = ''
        appendWidget()
        container.append(closeButton)
      }
    }

    closeButton.onclick = invokeWithoutDefault(close)
    container.append(closeButton)
  }

  return {
    refresh,
    focus,
    unmount: () => {
      unmountElement(widget)
    },
  }
}
