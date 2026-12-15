import React from 'react'
import { Icon } from './icons.jsx'
import { copy } from './locale.js'
import { AskContextChip } from './ask-context.jsx'
import { disposePdfWorker, PaperReaderTitle, PaperReaderView } from './PdfReader.jsx'

const NS = 'dshPaperReader'
const TAB_ID = 'dsh-paper-reader:view'
const TAB_KIND = 'dsh-paper-reader'

function translateNow(ctx, key) {
  let active = ''
  try {
    active = ctx?.locale?.getSnapshot?.().active ?? ''
  } catch {
    active = ''
  }
  const dict = active.toLowerCase().startsWith('zh') ? copy.zh : copy.en
  return dict[key] ?? copy.en[key] ?? key
}

function withEffect(ctx, factory) {
  try {
    if (typeof ctx.effect === 'function') return ctx.effect(factory)
  } catch {
    // fall through to a plain call
  }
  return factory()
}

/**
 * The Client half registers:
 *  - the two interface dictionaries (so host translations follow the locale),
 *  - one native right-Sidebar tab type with a guide row (the entry point),
 *  - the tab body and chip-title slots for that type.
 *
 * The tab is session-scoped because the native right Sidebar is; the reader
 * itself is device-local and does not belong to a workspace.
 */
export default {
  inject: ['slots'],
  apply(ctx) {
    withEffect(ctx, () => {
      const disposers = []
      try {
        if (ctx.locale?.register !== undefined) {
          disposers.push(ctx.locale.register(NS, 'en', copy.en))
          disposers.push(ctx.locale.register(NS, 'zh', copy.zh))
        }
      } catch {
        // Locale is optional; the reader carries its own copy fallback.
      }
      return () => {
        for (const dispose of disposers.reverse()) {
          try {
            dispose()
          } catch {
            // ignore
          }
        }
      }
    })

    withEffect(ctx, () => {
      const disposeBody = ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
        name: 'sidebar.right.pane.tab',
        key: TAB_ID,
        inject: () => ({ ctx }),
      }, PaperReaderView))
      const disposeTitle = ctx.slots.inject('sidebar.right.pane.tab.title', () => ctx.slots.register({
        name: 'sidebar.right.pane.tab.title',
        key: TAB_ID,
        inject: () => ({ ctx }),
      }, PaperReaderTitle))
      return () => {
        disposeBody()
        disposeTitle()
      }
    })

    // The passage handed to the conversation is shown in the composer dock, so
    // the user can see where the question came from and jump back to it.
    // It is registered defensively: the reader tab is the feature that must
    // survive even if the host ever drops that slot.

    let disposeTab
    let seat
    const installTab = (tabs) => {
      if (tabs === undefined || typeof tabs.register !== 'function') return
      disposeTab = tabs.register({
        id: TAB_ID,
        kind: TAB_KIND,
        multiple: false,
        keepMounted: true,
        title: () => translateNow(ctx, 'title'),
        guide: [{
          id: 'dsh-paper-reader',
          order: 2,
          title: () => translateNow(ctx, 'title'),
          description: () => translateNow(ctx, 'guideDesc'),
          icon: (props) => React.createElement(Icon, { name: 'book', size: props?.size ?? 16 }),
        }],
      })
    }

    if (typeof ctx.inject === 'function') {
      seat = ctx.inject(['sidebarRightTabs'], (injected) => {
        installTab(injected.get('sidebarRightTabs'))
        return () => {
          const dispose = disposeTab
          disposeTab = undefined
          try {
            dispose?.()
          } catch {
            // ignore
          }
        }
      })
    } else {
      try {
        installTab(ctx.get('sidebarRightTabs'))
      } catch {
        // The native right Sidebar is not mounted in this client.
      }
    }

    withEffect(ctx, () => {
      let disposeDock
      try {
        const AskChip = (props) => <AskContextChip {...props} ctx={ctx} />
        disposeDock = ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
          name: 'conversation.composer.dock',
          id: `${TAB_ID}:ask`,
          order: 5,
        }, AskChip))
      } catch {
        disposeDock = undefined
      }
      return () => {
        try {
          disposeDock?.()
        } catch {
          // ignore
        }
      }
    })

    withEffect(ctx, () => () => {
      try {
        seat?.dispose?.()
      } catch {
        // ignore
      }
      const dispose = disposeTab
      disposeTab = undefined
      try {
        dispose?.()
      } catch {
        // ignore
      }
      disposePdfWorker()
    })
  },
}
