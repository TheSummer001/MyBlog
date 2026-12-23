(() => {
  const syncToggle = () => {
    const toggle = document.getElementById('nav-darkmode-toggle')
    if (!toggle) return

    const isDark = document.documentElement.getAttribute('data-theme') === 'dark'
    toggle.setAttribute('aria-label', isDark ? '切换到日间模式' : '切换到夜间模式')
    toggle.setAttribute('title', isDark ? '切换到日间模式' : '切换到夜间模式')
    toggle.innerHTML = `<i class="fas ${isDark ? 'fa-moon' : 'fa-sun'}" aria-hidden="true"></i>`
  }

  const syncActiveNav = () => {
    const currentPath = window.location.pathname.replace(/index\.html$/, '') || '/'
    const links = document.querySelectorAll('#nav .menus_items a.site-page')
    links.forEach(link => {
      const href = link.getAttribute('href')
      if (!href || href.startsWith('http')) return
      const normalized = href.replace(/index\.html$/, '') || '/'
      const isActive = normalized === '/'
        ? currentPath === '/'
        : currentPath.startsWith(normalized)
      if (isActive) {
        link.setAttribute('aria-current', 'page')
      } else {
        link.removeAttribute('aria-current')
      }
    })
  }

  const bindToggle = () => {
    const toggle = document.getElementById('nav-darkmode-toggle')
    if (!toggle || toggle.dataset.bound === 'true') return

    toggle.dataset.bound = 'true'
    toggle.addEventListener('click', () => {
      const willChangeMode = document.documentElement.getAttribute('data-theme') === 'dark'
        ? 'light'
        : 'dark'

      if (willChangeMode === 'dark') {
        btf.activateDarkMode()
        GLOBAL_CONFIG.Snackbar !== undefined && btf.snackbarShow(GLOBAL_CONFIG.Snackbar.day_to_night)
      } else {
        btf.activateLightMode()
        GLOBAL_CONFIG.Snackbar !== undefined && btf.snackbarShow(GLOBAL_CONFIG.Snackbar.night_to_day)
      }

      btf.saveToLocal.set('theme', willChangeMode, 2)

      const themeChange = (window.globalFn && window.globalFn.themeChange) || {}
      Object.entries(themeChange).forEach(([key, changeTheme]) => {
        if (['disqus', 'disqusjs'].includes(key)) {
          setTimeout(() => changeTheme(willChangeMode), 300)
        } else {
          changeTheme(willChangeMode)
        }
      })
    })
  }

  const init = () => {
    bindToggle()
    syncToggle()
    syncActiveNav()
  }

  new MutationObserver(syncToggle).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme']
  })

  document.addEventListener('DOMContentLoaded', init)
  document.addEventListener('pjax:complete', init)
})()
