'use strict'

const buildArchiveBase = (helperContext) => {
  const archiveDir = (helperContext.config && helperContext.config.archive_dir) || 'archives'
  const raw = typeof helperContext.url_for === 'function'
    ? helperContext.url_for(archiveDir)
    : `/${archiveDir}`
  return raw.endsWith('/') ? raw : `${raw}/`
}

/**
 * Build a unified archive URL with optional category, tag(s), or section anchor.
 *
 * @param {object} [options]
 * @param {string} [options.category]
 * @param {string|string[]} [options.tag]
 * @param {'categories'|'tags'} [options.section]
 * @returns {string}
 */
function archiveFilterUrl(options = {}) {
  const base = buildArchiveBase(this)
  const params = new URLSearchParams()

  if (options.category) {
    params.set('category', String(options.category))
  }

  if (Array.isArray(options.tag)) {
    options.tag.filter(Boolean).forEach(tag => params.append('tag', String(tag)))
  } else if (options.tag) {
    params.append('tag', String(options.tag))
  }

  const query = params.toString()
  let hash = ''
  if (options.section === 'categories') {
    hash = '#archive-categories'
  } else if (options.section === 'tags') {
    hash = '#archive-tags'
  }

  return `${base}${query ? `?${query}` : ''}${hash}`
}

/**
 * Aggregate categories and tags from a Hexo post collection,
 * ordered by descending post count then locale-aware name.
 *
 * @param {object|Array} posts
 * @returns {{ categories: Array<{name: string, count: number}>, tags: Array<{name: string, count: number}> }}
 */
function collectArchiveTaxonomies(posts) {
  const list = posts && Array.isArray(posts.data)
    ? posts.data
    : (Array.isArray(posts) ? posts : [])

  const categoryCounts = new Map()
  const tagCounts = new Map()

  for (const post of list) {
    const postCategories = post && post.categories && Array.isArray(post.categories.data)
      ? post.categories.data
      : []
    const seenCategories = new Set()
    for (const cat of postCategories) {
      if (!cat || !cat.name || seenCategories.has(cat.name)) continue
      seenCategories.add(cat.name)
      categoryCounts.set(cat.name, (categoryCounts.get(cat.name) || 0) + 1)
    }

    const postTags = post && post.tags && Array.isArray(post.tags.data)
      ? post.tags.data
      : []
    const seenTags = new Set()
    for (const tag of postTags) {
      if (!tag || !tag.name || seenTags.has(tag.name)) continue
      seenTags.add(tag.name)
      tagCounts.set(tag.name, (tagCounts.get(tag.name) || 0) + 1)
    }
  }

  const sortEntries = (a, b) => {
    if (b.count !== a.count) return b.count - a.count
    return a.name.localeCompare(b.name, 'zh-Hans-CN', { sensitivity: 'base' })
  }

  const categories = Array.from(categoryCounts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort(sortEntries)

  const tags = Array.from(tagCounts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort(sortEntries)

  return { categories, tags }
}

hexo.extend.helper.register('archiveFilterUrl', archiveFilterUrl)
hexo.extend.helper.register('collectArchiveTaxonomies', collectArchiveTaxonomies)
