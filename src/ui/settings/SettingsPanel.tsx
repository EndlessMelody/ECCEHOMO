import { useEffect, useId, useState, type KeyboardEvent, type ReactNode } from 'react'
import { BINDABLE_ACTIONS, type BindableAction, type Settings, type SettingsGroup } from '../../contracts/settings'
import type { PsycheView, ReadingControlsSnapshot, ReadingView } from '../../contracts/view'
import { CharacterRail } from '../CharacterRail'
import { actionLabels, chordLabel, chordOf, conflictFor } from '../input/bindings'
import { ActionButton } from '../kit/ActionButton'
import { ReadingDialog } from '../kit/ReadingControls'
import { DialogueBand } from '../ReadingLine'
import { textStyle } from '../settingsStyle'
import readingStyles from '../reading.module.css'
import { ChoiceField, RangeField, ToggleField } from './fields'
import styles from './settings.module.css'

const tabs: readonly [SettingsGroup, string][] = [
  ['text', 'Văn bản'], ['audio', 'Âm thanh'], ['graphics', 'Hiển thị'],
  ['gameplay', 'Trò chơi'], ['controls', 'Điều khiển'], ['accessibility', 'Trợ năng'],
]
const percent = (value: number) => value + '%'

/** The last tab the player looked at, kept for the next visit (UI memory only; not a setting). */
const TAB_KEY = 'eccehomo.settings-tab'
function storedTab(): SettingsGroup {
  try {
    const value = localStorage.getItem(TAB_KEY)
    return tabs.some(([key]) => key === value) ? value as SettingsGroup : 'text'
  } catch { return 'text' }
}
function rememberTab(tab: SettingsGroup) {
  try { localStorage.setItem(TAB_KEY, tab) } catch { /* blocked storage: the tab is simply not remembered */ }
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = useId()
  return (
    <section className={styles.section} aria-labelledby={id}>
      <h3 id={id} className={styles.sectionTitle}>{title}</h3>
      {children}
    </section>
  )
}

const previewPsyche: PsycheView = {
  character: 'Eliora', items: [], memories: [], offers: {}, history: [],
  stats: [
    { id: 'fides', label: 'Đức tin', latin: 'Fides', value: 5, max: 10, lastDelta: 0 },
    { id: 'voluntas', label: 'Ý chí', latin: 'Voluntas', value: 4, max: 10, lastDelta: 0 },
    { id: 'memoria', label: 'Ký ức', latin: 'Memoria', value: 3, max: 10, lastDelta: 0 },
  ],
}
const previewLine = 'Ngay cả khi chuông đã im, ta vẫn còn nghe tiếng ngân trong đá.'

function Preview({ text, reducedMotion, reading, psyche }: { text: Settings['text']; reducedMotion: boolean; reading: ReadingView; psyche: PsycheView }) {
  const [visible, setVisible] = useState('')
  useEffect(() => {
    const start = performance.now()
    const sample = reading.previewText(previewLine)
    let frame = requestAnimationFrame(function tick(now) {
      const next = sample(now - start)
      setVisible(next.text)
      if (!next.complete) frame = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(frame)
  }, [reading])
  const immediate = reducedMotion || text.instant || text.reveal === 'fade'
  return (
    <figure className={styles.preview} style={textStyle(text)} data-reveal={text.instant ? 'instant' : text.reveal}
      data-reduced-motion={reducedMotion}>
      <figcaption>Xem trước</figcaption>
      <div className="visually-hidden">Eliora. {previewLine}</div>
      <DialogueBand preview name="Eliora" narration={false} text={previewLine} revealed={immediate ? previewLine : visible}
        lineKey={text.reveal} rail={<CharacterRail psyche={psyche} decorative />}>
        <span className={readingStyles.advance} data-static aria-hidden="true"><span /></span>
      </DialogueBand>
    </figure>
  )
}

function Bindings({ bindings, reading }: { bindings: Settings['controls']['bindings']; reading: ReadingView }) {
  const [capture, setCapture] = useState<{ action: BindableAction; index: number } | null>(null)
  const [message, setMessage] = useState('')

  function bind(event: KeyboardEvent, action: BindableAction, index: number) {
    if (capture?.action !== action || capture.index !== index || event.key === 'Tab') return
    event.preventDefault()
    event.stopPropagation()
    if (event.key === 'Escape') {
      setCapture(null)
      setMessage('')
      return
    }
    if (event.repeat || event.nativeEvent.isComposing) return
    const chord = chordOf(event.nativeEvent)
    if (!chord) return setMessage('Phím này không dùng được.')
    const conflict = conflictFor(bindings, chord, action)
    if (conflict) return setMessage(chordLabel(chord) + ' đang dùng cho ' + actionLabels[conflict] + '.')
    const next = bindings[action].filter((key, i) => i !== index && key !== chord)
    next.splice(index, 0, chord)
    reading.updateSettings('controls', { bindings: { ...bindings, [action]: next } })
    setCapture(null)
    setMessage('')
  }

  return (
    <>
      <p className={styles.note}>Chọn một phím tắt rồi nhấn phím mới. Esc hủy thao tác. Tab di chuyển tiêu điểm.</p>
      {BINDABLE_ACTIONS.map((action) => (
        <div className={styles.binding} key={action}>
          <span>{actionLabels[action]}</span>
          {[0, 1].map((index) => {
            const chord = bindings[action][index]
            const active = capture?.action === action && capture.index === index
            const caption = active ? 'Nhấn phím…' : chord ? chordLabel(chord) : 'Gán phím'
            return <div className={styles.bindingKeys} key={index}>
              <button type="button" data-rebinding={active || undefined}
                aria-label={actionLabels[action] + ' · Phím ' + (index + 1) + ' · ' + caption}
                onBlur={() => { if (active) { setCapture(null); setMessage('') } }}
                onClick={(event) => {
                  event.currentTarget.focus()
                  setCapture({ action, index })
                  setMessage('Đang chờ phím mới…')
                }}
                onKeyDown={(event) => bind(event, action, index)}>
                {caption}
              </button>
              {chord && <button type="button" aria-label={'Xóa ' + chordLabel(chord) + ' · ' + actionLabels[action]}
                onClick={() => reading.updateSettings('controls', {
                  bindings: { ...bindings, [action]: bindings[action].filter((_, i) => i !== index) },
                })}>×</button>}
            </div>
          })}
        </div>
      ))}
      <p role="status" className={styles.note}>{message}</p>
    </>
  )
}

export function SettingsPanel({ controls, reading, close, psyche = previewPsyche }: {
  controls: ReadingControlsSnapshot; reading: ReadingView; close: () => void; psyche?: PsycheView
}) {
  const [tab, setTabState] = useState<SettingsGroup>(storedTab)
  const setTab = (next: SettingsGroup) => { setTabState(next); rememberTab(next) }
  const [previewKey, replay] = useState(0)
  const [resetAll, setResetAll] = useState(false)
  const id = useId()
  const { text, graphics, gameplay, accessibility } = controls.settings
  const reducedMotion = accessibility.reducedMotion || controls.systemReducedMotion

  function keyTab(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = tabs.length - 1
    const target = event.key === 'ArrowRight' ? (index + 1) % tabs.length
      : event.key === 'ArrowLeft' ? (index + last) % tabs.length
      : event.key === 'Home' ? 0 : event.key === 'End' ? last : null
    if (target === null) return
    event.preventDefault()
    setTab(tabs[target][0])
    document.getElementById(id + '-' + tabs[target][0])?.focus()
  }

  return (
    <ReadingDialog label="Cài đặt" close={close} width="min(68rem, 94vw)" accessibility={accessibility}>
      <section className={readingStyles.readingPanel}>
        <header className={readingStyles.panelHeader}>
          <h2>Cài đặt</h2>
          <ActionButton label="Đóng" onActivate={close} />
        </header>
        <div className={styles.tabs} role="tablist" aria-label="Nhóm cài đặt">
          {tabs.map(([key, label], index) => (
            <button key={key} id={id + '-' + key} role="tab" type="button" aria-selected={tab === key}
              aria-controls={id + '-panel-' + key} tabIndex={tab === key ? 0 : -1}
              onKeyDown={(event) => keyTab(event, index)} onClick={() => setTab(key)}>{label}</button>
          ))}
        </div>
        {tabs.map(([key]) => (
          <div key={key} id={id + '-panel-' + key} role="tabpanel" tabIndex={0} hidden={tab !== key}
            aria-labelledby={id + '-' + key}>
            {tab === key && <>
              {key === 'text' && <div className={styles.textLayout}>
                <div>
                  <Section title="Nhịp đọc">
                  <RangeField label="Tốc độ chữ" min={0} max={100} value={text.speed}
                    format={percent}
                    onChange={(speed) => reading.updateSettings('text', { speed })} />
                  <ToggleField label="Hiện ngay" value={text.instant} onChange={(instant) => reading.updateSettings('text', { instant })} />
                  <RangeField label="Thời gian chờ tự động" min={0} max={100} value={text.autoDelay} format={percent}
                    onChange={(autoDelay) => reading.updateSettings('text', { autoDelay })} />
                  </Section>
                  <Section title="Chữ">
                  <RangeField label="Cỡ chữ" min={80} max={160} value={text.fontScale} format={percent}
                    onChange={(fontScale) => reading.updateSettings('text', { fontScale })} />
                  <ChoiceField label="Kiểu chữ" value={text.family} options={ [['serif', 'Có chân'], ['sans', 'Không chân']] }
                    onChange={(family) => reading.updateSettings('text', { family })} />
                  <ChoiceField label="Độ đậm" value={text.weight} options={ [['regular', 'Thường'], ['bold', 'Đậm']] }
                    onChange={(weight) => reading.updateSettings('text', { weight })} />
                  <RangeField label="Giãn dòng" min={1.3} max={2} step={0.01} value={text.lineHeight} format={(v) => v.toFixed(2)}
                    onChange={(lineHeight) => reading.updateSettings('text', { lineHeight })} />
                  </Section>
                  <Section title="Hộp thoại">
                  <RangeField label="Độ đục hộp thoại" min={20} max={100} value={text.boxOpacity} format={percent}
                    onChange={(boxOpacity) => reading.updateSettings('text', { boxOpacity })} />
                  <ToggleField label="Bóng chữ" value={text.shadow} onChange={(shadow) => reading.updateSettings('text', { shadow })} />
                  <ChoiceField label="Màu tên nhân vật" value={text.nameColor}
                    options={ [['rose', 'Hồng'], ['gold', 'Vàng'], ['ivory', 'Ngà'], ['lavender', 'Tím']] }
                    onChange={(nameColor) => reading.updateSettings('text', { nameColor })} />
                  <ChoiceField label="Hiệu ứng hiện chữ" value={text.reveal}
                    options={ [['typewriter', 'Từng chữ'], ['fade', 'Hiện dần']] }
                    onChange={(reveal) => reading.updateSettings('text', { reveal })} />
                  <ChoiceField label="Độ rộng hộp thoại" value={text.width}
                    options={ [['narrow', 'Hẹp'], ['standard', 'Vừa'], ['wide', 'Rộng']] }
                    onChange={(width) => reading.updateSettings('text', { width })} />
                  </Section>
                </div>
                <aside className={styles.previewPane}>
                  <Preview key={[previewKey, text.speed, text.instant, text.reveal, reducedMotion].join('/')}
                    text={text} reducedMotion={reducedMotion} reading={reading} psyche={psyche} />
                  <button type="button" className={styles.quiet} onClick={() => replay((n) => n + 1)}>Phát lại lời thoại</button>
                </aside>
              </div>}
              {key === 'audio' && <Section title="Âm thanh"><p className={styles.note}>Phiên bản này chưa có âm thanh.</p></Section>}
              {key === 'graphics' && <Section title="Thánh đường">
                <ChoiceField label="Chất lượng đồ họa" value={graphics.preset}
                  options={ [['auto', 'Tự động'], ['high', 'Cao'], ['medium', 'Vừa'], ['low', 'Thấp'], ['off', 'Tắt'], ['custom', 'Tùy chỉnh']] }
                  note="Tự động chọn theo máy. Tắt dùng nền tĩnh."
                  onChange={(preset) => reading.updateSettings('graphics', { preset })} />
                {graphics.preset === 'custom' && <>
                  <RangeField label="Độ phân giải" min={50} max={175} value={graphics.resolution} format={percent}
                    onChange={(resolution) => reading.updateSettings('graphics', { resolution })} />
                  <ToggleField label="Quầng sáng" value={graphics.bloom}
                    onChange={(bloom) => reading.updateSettings('graphics', { bloom })} />
                  <ToggleField label="Phản chiếu" value={graphics.reflections}
                    onChange={(reflections) => reading.updateSettings('graphics', { reflections })} />
                </>}
              </Section>}
              {key === 'gameplay' && <>
                {([
                  ['Tự động và Bỏ qua', 'Bỏ qua chỉ đi qua lời thoại đã đọc.', [['stopSkipAtChoices', 'Dừng Bỏ qua tại lựa chọn'], ['autoAfterChoice', 'Tiếp tục Tự động sau lựa chọn']]],
                  ['Lưu và xác nhận', undefined, [['autosave', 'Lưu tự động'], ['confirmQuickSave', 'Xác nhận ghi đè khi lưu nhanh'],
                    ['confirmQuickLoad', 'Xác nhận tải nhanh'], ['confirmLeave', 'Xác nhận khi rời tiến độ chưa lưu']]],
                ] as const).map(([title, note, fields]) => (
                  <Section key={title} title={title}>
                    {note && <p className={styles.note}>{note}</p>}
                    {fields.map(([field, label]) => (
                      <ToggleField key={field} label={label} value={gameplay[field]}
                        onChange={(value) => reading.updateSettings('gameplay', { [field]: value })} />
                    ))}
                  </Section>
                ))}
                <Section title="Menu nhanh">
                <ToggleField label="Tự ẩn menu nhanh" value={gameplay.quickMenuAutoHide}
                  onChange={(quickMenuAutoHide) => reading.updateSettings('gameplay', { quickMenuAutoHide })} />
                <ChoiceField label="Menu nhanh" value={gameplay.quickMenu}
                  options={ [['compact', 'Gọn'], ['expanded', 'Mở rộng'], ['minimal', 'Tối giản']] }
                  onChange={(quickMenu) => reading.updateSettings('gameplay', { quickMenu })} />
                <RangeField label="Thời gian chờ tự ẩn" min={3} max={5} value={gameplay.quickMenuDelay} format={(v) => v + ' giây'}
                  onChange={(quickMenuDelay) => reading.updateSettings('gameplay', { quickMenuDelay })} />
                </Section>
              </>}
              {key === 'controls' && <Section title="Phím tắt"><Bindings bindings={controls.settings.controls.bindings} reading={reading} /></Section>}
              {key === 'accessibility' && <Section title="Hiển thị và chuyển động">
                {([
                  ['reducedMotion', 'Giảm chuyển động'], ['highContrast', 'Tăng độ tương phản'],
                  ['persistentQuickMenu', 'Luôn hiện menu nhanh'], ['strongFocus', 'Viền tiêu điểm rõ hơn'],
                  ['staticBackground', 'Dùng nền tĩnh'],
                ] as const).map(([field, label]) => (
                  <ToggleField key={field} label={label} value={accessibility[field]}
                    note={field === 'reducedMotion' && controls.systemReducedMotion ? 'Thiết bị đang bật giảm chuyển động.' : undefined}
                    onChange={(value) => reading.updateSettings('accessibility', { [field]: value })} />
                ))}
                <RangeField label="Cỡ giao diện" min={80} max={140} value={accessibility.uiScale} format={percent}
                  onChange={(uiScale) => reading.updateSettings('accessibility', { uiScale })} />
              </Section>}
            </>}
          </div>
        ))}
        <footer className={readingStyles.panelFooter}>
          <div className={styles.resets}>
          {resetAll ? <>
            <span role="status">Khôi phục mặc định cho cả sáu tab?</span>
            <button type="button" className={styles.quiet} onClick={() => setResetAll(false)}>Hủy</button>
            <button type="button" className={styles.quiet} data-tone="warn" onClick={() => {
              reading.resetSettings()
              replay((n) => n + 1)
              setResetAll(false)
            }}>Khôi phục tất cả</button>
          </> : <>
            <button type="button" className={styles.quiet} onClick={() => { reading.resetSettings(tab); replay((n) => n + 1) }}>Khôi phục tab này</button>
            <button type="button" className={styles.quiet} onClick={() => setResetAll(true)}>Khôi phục mặc định</button>
          </>}
          </div>
          <ActionButton label="Xong" variant="primary" onActivate={close} />
        </footer>
      </section>
    </ReadingDialog>
  )
}
