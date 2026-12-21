const key = 'eccehomo:scriptorium:v1:workspace'
const breakpoint = '(max-width:1024px)'
const dockNames = Object.freeze({ left: 'Left', right: 'Right', center: 'Center', bottom: 'Bottom' })
const presetNames = Object.freeze({ standard: 'Narrative', focus: 'Writing', compact: 'Debugging' })
const minimum = 174
const maximum = 465
const defaultLayout = {
  preset: 'standard', leftWidth: null, rightWidth: null, leftHidden: false, rightHidden: false,
  defaultDock: 'bottom', viewId: null, docks: Object.freeze({}),
}

export const workspacePresets = Object.freeze({
  standard: Object.freeze(defaultLayout),
  focus: Object.freeze({ ...defaultLayout, preset: 'focus', leftHidden: true, rightHidden: true }),
  compact: Object.freeze({ ...defaultLayout, preset: 'compact', leftWidth: 186, rightWidth: 265, rightHidden: true }),
})

const isDock = value => typeof value === 'string' && Object.hasOwn(dockNames, value)
const isView = value => typeof value === 'string' && /^[a-z][a-z0-9_.:-]{0,127}$/i.test(value)
const width = value => Number.isFinite(value) ? Math.max(minimum, Math.min(maximum, Math.round(value))) : null

export function normaliseLayout(input) {
  const data = input && typeof input === 'object' ? input : {}
  const name = typeof data.preset === 'string' && Object.hasOwn(workspacePresets, data.preset) ? data.preset : 'standard'
  const preset = workspacePresets[name]
  const docks = Object.fromEntries(Object.entries(data.docks ?? {})
    .filter(([id, dock]) => isView(id) && isDock(dock)).slice(0, 100))
  return {
    preset: name,
    leftWidth: width(data.leftWidth) ?? preset.leftWidth,
    rightWidth: width(data.rightWidth) ?? preset.rightWidth,
    leftHidden: typeof data.leftHidden === 'boolean' ? data.leftHidden : preset.leftHidden,
    rightHidden: typeof data.rightHidden === 'boolean' ? data.rightHidden : preset.rightHidden,
    defaultDock: isDock(data.defaultDock) ? data.defaultDock : preset.defaultDock,
    viewId: isView(data.viewId) ? data.viewId : null,
    docks,
  }
}

export function createWorkspace({ by, el, button, dialog, note, onReset, onPreset }) {
  const workspace = by('workspace')
  const splitters = [...workspace.querySelectorAll('.splitter[data-side]')]
  const media = window.matchMedia(breakpoint)
  let projectId
  let layout = normaliseLayout()
  let user = { preset: 'standard', defaultDock: 'bottom' }
  let active
  let returnFocus
  let attached = false
  let storageWarning = false

  function read(entry) {
    let raw
    try {
      raw=window.localStorage.getItem(entry)
      return JSON.parse(raw??'null')
    } catch {
      try{if(raw)window.localStorage.setItem(entry+':backup',raw)}catch{ /* Layout can still use defaults. */ }
      return null
    }
  }

  function write(entry, value) {
    try {
      window.localStorage.setItem(entry, JSON.stringify(value))
    } catch {
      if (!storageWarning) note?.('Could not save the layout. Changes will remain active for this session.')
      storageWarning = true
    }
  }

  function projectKey(id) {
    return key + ':project:' + encodeURIComponent(id)
  }

  function refreshSeparators() {
    for (const item of splitters) {
      const side = item.dataset.side
      const panel = by(side === 'left' ? 'outline-panel' : 'inspector')
      if (!panel) continue
      item.setAttribute('aria-controls', panel.id)
      item.setAttribute('aria-valuemin', minimum)
      item.setAttribute('aria-valuemax', maximum)
      item.setAttribute('aria-valuenow', width(panel.offsetWidth || layout[side + 'Width']) ?? (side === 'left' ? 236 : 316))
    }
  }

  function refreshToggleState() {
    by('toggle-outline')?.setAttribute('aria-expanded', String(!workspace.classList.contains('hide-left')))
    const rightOpen = media.matches
      ? workspace.classList.contains('inspect-open') && !workspace.classList.contains('hide-right')
      : !workspace.classList.contains('hide-right')
    by('toggle-inspector')?.setAttribute('aria-expanded', String(rightOpen))
  }

  function apply() {
    for (const side of ['left', 'right']) {
      const value = layout[side + 'Width']
      if (value === null) workspace.style.removeProperty('--' + side)
      else workspace.style.setProperty('--' + side, value + 'px')
      workspace.classList.toggle('hide-' + side, layout[side + 'Hidden'])
    }
    refreshToggleState()
    refreshSeparators()
  }

  function hideMount(mount) {
    mount.hidden = true
    mount.replaceChildren()
  }

  function restore(id) {
    if (active) hideMount(active.host)
    active = undefined
    returnFocus = undefined
    projectId = typeof id === 'string' && id.length > 0 && id.length <= 250 ? id : undefined
    const storedUser = normaliseLayout(read(key + ':user'))
    user = { preset: storedUser.preset, defaultDock: storedUser.defaultDock }
    layout = normaliseLayout(projectId ? read(projectKey(projectId)) ?? user : user)
    workspace.classList.remove('inspect-open')
    apply()
    return normaliseLayout(layout)
  }

  function save() {
    layout.leftHidden = workspace.classList.contains('hide-left')
    layout.rightHidden = workspace.classList.contains('hide-right')
    const stored = normaliseLayout(layout)
    if (projectId) write(projectKey(projectId), stored)
    refreshToggleState()
    refreshSeparators()
    return stored
  }

  function configure() {
    const layoutPreset = select('Current layout', presetNames, layout.preset)
    const futurePreset = select('Layout for new projects', presetNames, user.preset)
    const viewDock = select('Default extension panel position', dockNames, user.defaultDock)
    const left = el('input', { type: 'checkbox', checked: !layout.leftHidden })
    const right = el('input', { type: 'checkbox', checked: !layout.rightHidden })
    const location = active ? select('Current panel position', dockNames, active.dock) : undefined
    const mountId = active?.id
    const current = el('form', { class: 'workspace-settings' },
      layoutPreset.label,
      el('label', {}, left, ' Show outline'),
      el('label', {}, right, ' Show node inspector'),
      location?.label,
      futurePreset.label, viewDock.label,
      el('div', { class: 'workspace-settings-actions' },
        button('Reset', reset, { type: 'button' }), el('button', { type: 'submit', class: 'primary', text: 'Apply' })))
    layoutPreset.control.addEventListener('change', () => {
      const preset = workspacePresets[layoutPreset.control.value]
      left.checked = !preset.leftHidden
      right.checked = !preset.rightHidden
    })
    current.addEventListener('submit', event => {
      event.preventDefault()
      const preset = layoutPreset.control.value
      const switched = preset !== layout.preset
      if (switched) {
        layout = normaliseLayout({ ...workspacePresets[preset], viewId: layout.viewId, docks: layout.docks })
      }
      layout.leftHidden = !left.checked
      layout.rightHidden = !right.checked
      user = { preset: futurePreset.control.value, defaultDock: viewDock.control.value }
      layout.defaultDock = user.defaultDock
      write(key + ':user', user)
      if (media.matches) workspace.classList.toggle('inspect-open', right.checked)
      apply()
      if (active && location && active.id === mountId && active.dock !== location.control.value) {
        const contents = [...active.host.childNodes]
        mount(mountId, location.control.value, contents)
      }
      save()
      by('dialog')?.close()
      if(switched)onPreset?.(preset)
    })
    dialog('Workspace layout', current)
    layoutPreset.control.focus()
  }

  function reset() {
    onReset?.()
    closeView(false)
    user = { preset: 'standard', defaultDock: 'bottom' }
    layout = normaliseLayout()
    workspace.classList.remove('inspect-open')
    write(key + ':user', user)
    apply()
    save()
    by('dialog')?.close()
  }

  function select(label, choices, selected) {
    const control = el('select', {}, ...Object.entries(choices).map(([value, text]) => el('option', { value, text })))
    control.value = selected
    return { control, label: el('label', {}, el('span', { text: label }), control) }
  }

  function mount(id, dock, children) {
    const target = by('extension-' + dock)
    if (!target) throw Error('Missing dock: ' + dock)
    if (active?.host !== target && active) hideMount(active.host)
    if (!active) returnFocus = document.activeElement
    for (const name of Object.keys(dockNames)) {
      const other = by('extension-' + name)
      if (other && other !== target) other.hidden = true
    }
    target.hidden = false
    target.classList.add('extension-view-host')
    target.replaceChildren(...children)
    active = { id, dock, host: target }
    layout.viewId = id
    layout.docks = { ...layout.docks, [id]: dock }
    if (dock === 'left' || dock === 'right') {
      workspace.classList.remove('hide-' + dock)
      if (dock === 'right' && media.matches) workspace.classList.add('inspect-open')
    }
    save()
    return target
  }

  function mountView(id, preferredDock) {
    if (!isView(id)) throw Error('Invalid panel ID')
    const dock = Object.hasOwn(layout.docks, id) ? layout.docks[id] : isDock(preferredDock) ? preferredDock : layout.defaultDock
    return mount(id, dock, [])
  }

  function closeView(focus = true) {
    if (active) hideMount(active.host)
    active = undefined
    layout.viewId = null
    save()
    if (focus) {
      if (returnFocus?.isConnected && !returnFocus.closest('[hidden], dialog:not([open])')) returnFocus.focus()
      else by('palette')?.focus()
    }
    returnFocus = undefined
  }

  function attach() {
    if (attached) return
    attached = true
    for (const item of splitters) {
      const side = item.dataset.side
      const panel = by(side === 'left' ? 'outline-panel' : 'inspector')
      const direction = side === 'left' ? 1 : -1
      let drag
      const resize = value => {
        layout[side + 'Width'] = width(value)
        workspace.style.setProperty('--' + side, layout[side + 'Width'] + 'px')
        refreshSeparators()
      }
      item.addEventListener('pointerdown', event => {
        if (event.button !== 0) return
        item.setPointerCapture(event.pointerId)
        drag = { pointer: event.pointerId, x: event.clientX, size: panel.offsetWidth, original: layout[side + 'Width'] }
      })
      item.addEventListener('pointermove', event => {
        if (drag && drag.pointer === event.pointerId) resize(drag.size + (event.clientX - drag.x) * direction)
      })
      item.addEventListener('pointerup', event => {
        if (drag?.pointer !== event.pointerId) return
        drag = undefined
        save()
      })
      function cancelDrag(event) {
        if (drag?.pointer !== event.pointerId) return
        layout[side + 'Width'] = drag.original
        drag = undefined
        apply()
      }
      item.addEventListener('pointercancel', cancelDrag)
      item.addEventListener('lostpointercapture', cancelDrag)
      item.addEventListener('keydown', event => {
        const delta = { ArrowLeft: -16, ArrowRight: 16 }[event.key]
        if (event.key !== 'Home' && event.key !== 'End' && !delta) return
        event.preventDefault()
        if (event.key === 'Home') resize(minimum)
        else if (event.key === 'End') resize(maximum)
        else resize(panel.offsetWidth + delta * direction)
        save()
      })
    }
    media.addEventListener('change', () => { refreshToggleState(); refreshSeparators() })
    apply()
  }

  return { restore, configure, save, attach, mountView, closeView, get settings() { return normaliseLayout(layout) } }
}
