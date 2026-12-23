(() => {
  'use strict'

  const safeParseArray = (raw) => {
    if (!raw) return []
    try {
      const parsed = JSON.parse(raw)
      return Array.isArray(parsed) ? parsed.map(item => String(item).trim()).filter(Boolean) : []
    } catch {
      return []
    }
  }

  const initArchiveFilter = () => {
    const root = document.querySelector('[data-archive-root]')
    if (!root || root.dataset.filterBound === 'true') return
    root.dataset.filterBound = 'true'

    const listEl = root.querySelector('[data-archive-list]')
    const visibleCountEl = root.querySelector('[data-archive-visible-count]')
    const summaryEl = root.querySelector('[data-archive-summary]')
    const activePillsEl = root.querySelector('[data-archive-active-pills]')
    const statusBarEl = root.querySelector('[data-archive-status-bar]')
    const emptyEl = root.querySelector('[data-archive-empty]')
    const emptyDescEl = root.querySelector('[data-archive-empty-desc]')
    const allCategoryBtn = root.querySelector('[data-filter-reset-category]')
    const categoryButtons = Array.from(root.querySelectorAll('[data-filter-category]'))
    const tagButtons = Array.from(root.querySelectorAll('[data-filter-tag]'))
    const resetButtons = Array.from(root.querySelectorAll('[data-archive-reset]'))
    const yearHeadings = Array.from(root.querySelectorAll('[data-archive-year-heading]'))

    const items = Array.from(root.querySelectorAll('[data-archive-item]')).map(el => ({
      el,
      year: el.dataset.archiveYear || '',
      categories: new Set(safeParseArray(el.dataset.categories)),
      tags: new Set(safeParseArray(el.dataset.tags)),
      inlineCategories: Array.from(el.querySelectorAll('[data-inline-category]')),
      inlineTags: Array.from(el.querySelectorAll('[data-inline-tag]'))
    }))

    const totalCount = items.length

    const canonicalCategories = new Map()
    categoryButtons.forEach(btn => {
      const name = btn.dataset.filterCategory
      if (name) canonicalCategories.set(name.toLowerCase(), name)
    })

    const canonicalTags = new Map()
    tagButtons.forEach(btn => {
      const name = btn.dataset.filterTag
      if (name) canonicalTags.set(name.toLowerCase(), name)
    })

    const resolveCategory = (raw) => {
      const cleaned = String(raw || '').trim()
      if (!cleaned) return null
      return canonicalCategories.get(cleaned.toLowerCase()) || cleaned
    }

    const resolveTag = (raw) => {
      const cleaned = String(raw || '').trim()
      if (!cleaned) return null
      return canonicalTags.get(cleaned.toLowerCase()) || cleaned
    }

    const state = {
      category: null,
      tags: new Set()
    }

    const readStateFromUrl = () => {
      const params = new URLSearchParams(window.location.search)
      state.category = resolveCategory(params.get('category'))
      state.tags.clear()

      const rawTags = params.getAll('tag')
      const legacyCommaTags = params.get('tags')
      if (legacyCommaTags) {
        legacyCommaTags.split(',').forEach(part => rawTags.push(part))
      }

      rawTags.forEach(raw => {
        const resolved = resolveTag(raw)
        if (resolved) state.tags.add(resolved)
      })
    }

    const syncUrl = () => {
      const params = new URLSearchParams()
      if (state.category) {
        params.set('category', state.category)
      }
      state.tags.forEach(tag => params.append('tag', tag))

      const query = params.toString()
      const nextUrl = `${window.location.pathname}${query ? `?${query}` : ''}`
      const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`
      if (nextUrl !== currentUrl) {
        window.history.replaceState(null, '', nextUrl)
      }
    }

    const matchesTags = (item, requiredTags) => {
      for (const tag of requiredTags) {
        if (!item.tags.has(tag)) return false
      }
      return true
    }

    const matchesAll = (item, category, requiredTags) => {
      if (category && !item.categories.has(category)) return false
      return matchesTags(item, requiredTags)
    }

    const createActivePill = (kind, value) => {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = `archive-pill archive-pill--${kind}`
      if (kind === 'category') {
        btn.dataset.removeCategory = ''
        btn.setAttribute('aria-label', `移除分类筛选：${value}`)
      } else {
        btn.dataset.removeTag = value
        btn.setAttribute('aria-label', `移除标签筛选：${value}`)
      }

      const prefix = document.createElement('span')
      prefix.className = 'archive-pill__kind'
      prefix.textContent = kind === 'category' ? '分类' : '标签'

      const text = document.createElement('span')
      text.className = 'archive-pill__value'
      text.textContent = value

      const close = document.createElement('span')
      close.className = 'archive-pill__remove'
      close.setAttribute('aria-hidden', 'true')
      close.textContent = '×'

      btn.append(prefix, text, close)
      return btn
    }

    const render = () => {
      const hasFilters = Boolean(state.category) || state.tags.size > 0
      const visibleByYear = new Map()
      let visibleCount = 0

      items.forEach(item => {
        const matched = matchesAll(item, state.category, state.tags)
        item.el.hidden = !matched

        if (matched) {
          visibleCount += 1
          visibleByYear.set(item.year, (visibleByYear.get(item.year) || 0) + 1)
        }

        item.inlineCategories.forEach(btn => {
          const isActive = Boolean(state.category) && btn.dataset.inlineCategory === state.category
          btn.classList.toggle('is-active', isActive)
          btn.setAttribute('aria-pressed', String(isActive))
        })

        item.inlineTags.forEach(btn => {
          const isActive = state.tags.has(btn.dataset.inlineTag)
          btn.classList.toggle('is-active', isActive)
          btn.setAttribute('aria-pressed', String(isActive))
        })
      })

      yearHeadings.forEach(heading => {
        const year = heading.dataset.archiveYearHeading || ''
        const count = visibleByYear.get(year) || 0
        heading.hidden = count === 0
        const countEl = heading.querySelector('[data-archive-year-count]')
        if (countEl) countEl.textContent = `${count} 篇`
      })

      if (visibleCountEl) {
        visibleCountEl.textContent = String(visibleCount)
        const metricEl = visibleCountEl.closest('.archive-hub__metric')
        if (metricEl) {
          metricEl.setAttribute('aria-label', `当前显示 ${visibleCount} 篇，共 ${totalCount} 篇文章`)
        }
      }

      // Dynamic counts for category chips (respecting currently selected tags)
      let allCategoryCount = 0
      items.forEach(item => {
        if (matchesTags(item, state.tags)) allCategoryCount += 1
      })

      if (allCategoryBtn) {
        const isAllActive = !state.category
        allCategoryBtn.classList.toggle('is-active', isAllActive)
        allCategoryBtn.setAttribute('aria-pressed', String(isAllActive))
        const countEl = allCategoryBtn.querySelector('[data-chip-count]')
        if (countEl) countEl.textContent = String(allCategoryCount)
      }

      categoryButtons.forEach(btn => {
        const name = btn.dataset.filterCategory
        const isActive = state.category === name
        let count = 0
        items.forEach(item => {
          if (matchesAll(item, name, state.tags)) count += 1
        })

        btn.classList.toggle('is-active', isActive)
        btn.classList.toggle('is-empty', count === 0 && !isActive)
        btn.setAttribute('aria-pressed', String(isActive))
        const countEl = btn.querySelector('[data-chip-count]')
        if (countEl) countEl.textContent = String(count)
      })

      // Dynamic counts for tag chips (prospective AND intersection with current selection)
      tagButtons.forEach(btn => {
        const name = btn.dataset.filterTag
        const isActive = state.tags.has(name)
        let count = 0

        if (isActive) {
          count = visibleCount
        } else {
          items.forEach(item => {
            if (item.tags.has(name) && matchesAll(item, state.category, state.tags)) {
              count += 1
            }
          })
        }

        btn.classList.toggle('is-active', isActive)
        btn.classList.toggle('is-empty', count === 0 && !isActive)
        btn.setAttribute('aria-pressed', String(isActive))
        const countEl = btn.querySelector('[data-chip-count]')
        if (countEl) countEl.textContent = String(count)
      })

      if (statusBarEl) {
        statusBarEl.classList.toggle('has-active-filters', hasFilters)
      }

      if (summaryEl) {
        summaryEl.textContent = hasFilters
          ? `已筛选 · 命中 ${visibleCount} / ${totalCount} 篇`
          : `全部文章 · 共 ${totalCount} 篇`
      }

      if (activePillsEl) {
        activePillsEl.replaceChildren()
        if (hasFilters) {
          if (state.category) {
            activePillsEl.appendChild(createActivePill('category', state.category))
          }
          state.tags.forEach(tag => {
            activePillsEl.appendChild(createActivePill('tag', tag))
          })
          activePillsEl.hidden = false
        } else {
          activePillsEl.hidden = true
        }
      }

      resetButtons.forEach(btn => {
        if (btn.classList.contains('archive-filter__reset')) {
          btn.disabled = !hasFilters
        }
      })

      if (listEl) {
        listEl.hidden = visibleCount === 0
      }

      if (emptyEl) {
        emptyEl.hidden = visibleCount > 0
        if (visibleCount === 0 && emptyDescEl) {
          const conditions = []
          if (state.category) conditions.push(`分类「${state.category}」`)
          if (state.tags.size > 0) {
            conditions.push(`标签「${Array.from(state.tags).join(' + ')}」`)
          }
          emptyDescEl.textContent = conditions.length
            ? `当前条件（${conditions.join('，')}）下暂无匹配文章，可取消部分标签或重置筛选查看全部内容。`
            : '暂无文章。'
        }
      }
    }

    const applyUpdate = () => {
      syncUrl()
      render()
    }

    root.addEventListener('click', event => {
      const target = event.target instanceof Element ? event.target.closest('button') : null
      if (!target || !root.contains(target)) return

      if (target.hasAttribute('data-archive-reset')) {
        if (!state.category && state.tags.size === 0) return
        state.category = null
        state.tags.clear()
        applyUpdate()
        return
      }

      if (target.hasAttribute('data-filter-reset-category') || target.hasAttribute('data-remove-category')) {
        if (!state.category) return
        state.category = null
        applyUpdate()
        return
      }

      if (target.hasAttribute('data-filter-category')) {
        const name = target.dataset.filterCategory
        state.category = state.category === name ? null : name
        applyUpdate()
        return
      }

      if (target.hasAttribute('data-inline-category')) {
        const name = resolveCategory(target.dataset.inlineCategory)
        state.category = state.category === name ? null : name
        applyUpdate()
        return
      }

      if (target.hasAttribute('data-filter-tag')) {
        const name = target.dataset.filterTag
        if (state.tags.has(name)) {
          state.tags.delete(name)
        } else {
          state.tags.add(name)
        }
        applyUpdate()
        return
      }

      if (target.hasAttribute('data-inline-tag')) {
        const name = resolveTag(target.dataset.inlineTag)
        if (!name) return
        if (state.tags.has(name)) {
          state.tags.delete(name)
        } else {
          state.tags.add(name)
        }
        applyUpdate()
        return
      }

      if (target.hasAttribute('data-remove-tag')) {
        const name = target.dataset.removeTag
        if (!state.tags.has(name)) return
        state.tags.delete(name)
        applyUpdate()
      }
    })

    window.addEventListener('popstate', () => {
      readStateFromUrl()
      render()
    })

    readStateFromUrl()
    render()
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initArchiveFilter)
  } else {
    initArchiveFilter()
  }
  document.addEventListener('pjax:complete', initArchiveFilter)
})()
