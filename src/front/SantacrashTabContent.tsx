import React, { useEffect, useRef, useState } from 'react'
import { IContentProps, ChannelAppBar, ChannelNotStarted } from '@kwirthmagnify/kwirth-common-front'
import {
    Box, Drawer, FormControlLabel, IconButton, ListItemIcon, ListItemText, Menu, MenuItem, MenuList, Paper, Switch, Typography
} from '@mui/material'
import { Menu as MenuIcon, MoreVert, Settings } from '@mui/icons-material'
import { SantacrashLegend } from './SantacrashLegend'
import { SantacrashLetter } from './SantacrashLetter'
import { version as VERSION } from '../../package.json'
import { SantacrashSettingsDialog } from './SantacrashSetup'
import { Present } from './icons'
import { ISantacrashData } from './SantacrashData'
import { ISantacrashConfig, SantacrashConfig } from './SantacrashConfig'
import { IPresent } from '../common/SantacrashTypes'
import { Scene } from './scene/Scene'
import { STATE_TEXT, ageOf, countsOf, keyOf, sceneStateOf } from './Presents'
import { requestDetail } from './Detail'
import { unlock } from './Sound'

const TOOLTIP_WIDTH = 260

const reducedMotionQuery = (): MediaQueryList | undefined =>
    typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : undefined

/** The pod, its owner and its state in words: the hover tooltip (RF3). */
const PresentSummary: React.FC<{ present: IPresent }> = ({ present }) => (
    <>
        <Typography variant='body2' sx={{ fontWeight: 'bold', wordBreak: 'break-all' }}>{present.name}</Typography>
        <Typography variant='caption' component='div' sx={{ color: 'text.secondary' }}>
            {present.namespace}{present.owner ? ` · ${present.owner}` : ''}
        </Typography>
        <Typography variant='body2'>
            {STATE_TEXT[present.state]}{present.reason && present.reason !== STATE_TEXT[present.state] ? ` · ${present.reason}` : ''}
        </Typography>
        <Typography variant='caption' component='div' sx={{ color: 'text.secondary' }}>
            {present.restarts} restarts{present.created ? ` · ${ageOf(present.created)}` : ''}
        </Typography>
    </>
)

export const SantacrashTabContent: React.FC<IContentProps> = (props: IContentProps) => {
    const data = props.channelObject?.data as ISantacrashData
    const config = props.channelObject?.config as ISantacrashConfig
    const [, setVersion] = useState(0)
    const [hover, setHover] = useState<IPresent | undefined>(undefined)
    const [reduced, setReduced] = useState(() => reducedMotionQuery()?.matches ?? false)
    const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null)
    const [settingsOpen, setSettingsOpen] = useState(false)

    // The tab fills the window from wherever it starts; the top is measured against the PAGE (+ scrollY), not the
    // viewport: measured against the viewport, any scroll of the page makes the tab grow by that much, for ever.
    const containerRef = useRef<HTMLDivElement | null>(null)
    const [containerTop, setContainerTop] = useState(0)
    useEffect(() => {
        const update = () => { if (containerRef.current) setContainerTop(containerRef.current.getBoundingClientRect().top + window.scrollY) }
        update()
        const ro = new ResizeObserver(update)
        ro.observe(document.body)
        return () => ro.disconnect()
    }, [])

    // RF7: the system's reduced motion turns the animation off by itself.
    useEffect(() => {
        const query = reducedMotionQuery()
        if (!query) return
        const change = () => setReduced(query.matches)
        query.addEventListener('change', change)
        return () => query.removeEventListener('change', change)
    }, [])

    // The scene lives while the channel runs, sized to its box.
    const sceneBoxRef = useRef<HTMLDivElement | null>(null)
    const canvasRef = useRef<HTMLCanvasElement | null>(null)
    const sceneRef = useRef<Scene | undefined>(undefined)
    const started = Boolean(data?.started)
    useEffect(() => {
        const box = sceneBoxRef.current
        const canvas = canvasRef.current
        if (!started || !box || !canvas) return
        const scene = new Scene(canvas)
        sceneRef.current = scene
        const fit = () => scene.resize(box.clientWidth, box.clientHeight, window.devicePixelRatio || 1)
        fit()
        const ro = new ResizeObserver(fit)
        ro.observe(box)
        scene.start()
        return () => {
            ro.disconnect()
            scene.stop()
            sceneRef.current = undefined
        }
    }, [started])

    const snow = config?.snow ?? true
    const motion = (config?.motion ?? true) && !reduced
    useEffect(() => {
        sceneRef.current?.setOptions({ snow, motion })
    }, [snow, motion, started])

    // Every refresh of the channel hands the scene the pods as they are now; the scene works out what changed.
    useEffect(() => {
        if (started && data) sceneRef.current?.setState(sceneStateOf(data.presents.values(), data.onlyBroken))
    })

    // The tooltip follows the mouse; it goes to the left of it near the right edge.
    const tooltipRef = useRef<HTMLDivElement | null>(null)
    const mouseRef = useRef({ x: 0, y: 0 })
    const placeTooltip = () => {
        const tip = tooltipRef.current
        const box = sceneBoxRef.current
        if (!tip || !box) return
        const { x, y } = mouseRef.current
        tip.style.left = `${x + 14 + TOOLTIP_WIDTH > box.clientWidth ? x - 14 - TOOLTIP_WIDTH : x + 14}px`
        tip.style.top = `${Math.min(y + 14, Math.max(0, box.clientHeight - tip.offsetHeight - 4))}px`
    }
    useEffect(placeTooltip)

    // Not started: the common screen every extension shows (icon and name, what starting gives, a Start button).
    if (!started) {
        return (
            <>
            <ChannelAppBar channelObject={props.channelObject} icon={<Present />} name='Santa Crash' />
            <Box ref={containerRef} sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', height: `calc(100vh - ${containerTop}px - 8px)`, px: 4 }}>
                <ChannelNotStarted icon={<Present />} name='Santa Crash' hint="Santa Crash not started. Start the channel to see your pods as presents on Santa's sleigh." channelObject={props.channelObject} />
            </Box>
            </>
        )
    }

    const fullscreen = props.channelObject.isFullscreen === true

    const [delivered, crashed, wrapping] = countsOf(data.presents.values())

    const pointAt = (e: React.MouseEvent<HTMLCanvasElement>): IPresent | undefined => {
        const rect = e.currentTarget.getBoundingClientRect()
        return sceneRef.current?.presentAt(e.clientX - rect.left, e.clientY - rect.top)
    }

    const onMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
        const rect = e.currentTarget.getBoundingClientRect()
        mouseRef.current = { x: e.clientX - rect.left, y: e.clientY - rect.top }
        const present = pointAt(e)
        if (present?.namespace !== hover?.namespace || present?.name !== hover?.name || present?.state !== hover?.state) setHover(present)
        else placeTooltip()
    }

    const onClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
        if (config?.sound) unlock()
        // the sleigh bobs: a click on the edge of a present can miss it by now, so the one the tooltip shows counts
        const present = pointAt(e) ?? hover
        if (!present) return
        data.selected = keyOf(present)
        data.detail = undefined
        requestDetail(props.channelObject, present)
        setVersion(v => v + 1)
    }

    const closeLetter = () => {
        data.selected = undefined
        data.detail = undefined
        setVersion(v => v + 1)
    }

    const toggleOnlyBroken = (checked: boolean) => {
        data.onlyBroken = checked
        setVersion(v => v + 1)
    }

    // Settings while running: the same dialog as on Start, applied to this tab at once.
    const settingsClosed = (changed: ISantacrashConfig | undefined) => {
        setSettingsOpen(false)
        if (changed && props.channelObject.config) Object.assign(props.channelObject.config, changed)
        setVersion(v => v + 1)
    }

    // ── Menu: the ⋮ in a tab; in full screen the hamburger on the common bar and a drawer ──────────────────────────
    const closeMenu = () => setMenuAnchor(null)
    const menuItems = (
        <MenuItem onClick={() => { closeMenu(); setSettingsOpen(true) }}>
            <ListItemIcon><Settings fontSize='small' /></ListItemIcon>
            <ListItemText>Settings</ListItemText>
        </MenuItem>
    )
    const menuButton = (
        <IconButton size='small' aria-label='More' onClick={(e) => setMenuAnchor(menuAnchor ? null : e.currentTarget)}>
            {fullscreen ? <MenuIcon fontSize='small' /> : <MoreVert fontSize='small' />}
        </IconButton>
    )

    return (
        <>
        {/* In full screen the core hides its tab bar: the common bar says what this is and where, with the hamburger (nothing otherwise). */}
        <ChannelAppBar channelObject={props.channelObject} icon={<Present />} name='Santa Crash' menu={menuButton} />
        <Box ref={containerRef} sx={{ display: 'flex', flexDirection: 'column', height: `calc(100vh - ${containerTop}px - 8px)` }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, px: 2, py: 0.5 }}>
                <Typography variant='body2'>🎁 Delivered {delivered} · 💥 Crashed {crashed} · ⏳ Wrapping {wrapping}</Typography>
                <Box sx={{ flex: 1 }} />
                <FormControlLabel sx={{ ml: 0 }} control={<Switch size='small' checked={data.onlyBroken} onChange={(e) => toggleOnlyBroken(e.target.checked)} />} label='Only broken' />
                {/* in a tab, the ⋮ at the far right; in full screen the hamburger is on the bar */}
                {fullscreen ? null : menuButton}
            </Box>
            {fullscreen
                ? (
                    <Drawer anchor='left' open={Boolean(menuAnchor)} onClose={closeMenu} sx={{ '& .MuiDrawer-paper': { mt: '64px', height: 'calc(100% - 64px)', width: 260 } }}>
                        <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
                            <MenuList sx={{ flex: 1 }}>{menuItems}</MenuList>
                            <Typography variant='caption' sx={{ px: 1, pb: 0.5, color: 'text.disabled', fontSize: 10, fontWeight: 100 }}>
                                {`Santa Crash v${VERSION}`}{props.channelObject.kwirthVersion ? ` · Kwirth v${props.channelObject.kwirthVersion}` : ''}
                            </Typography>
                        </Box>
                    </Drawer>
                )
                : <Menu anchorEl={menuAnchor} open={Boolean(menuAnchor)} onClose={closeMenu}>{menuItems}</Menu>}
            {settingsOpen && <SantacrashSettingsDialog config={config ?? new SantacrashConfig()} onClose={settingsClosed} />}
            <Box sx={{ flex: 1, display: 'flex', minHeight: 0 }}>
                <Box ref={sceneBoxRef} sx={{ flex: 1, minWidth: 0, position: 'relative', overflow: 'hidden' }}>
                    <canvas ref={canvasRef} onMouseMove={onMove} onMouseLeave={() => setHover(undefined)} onClick={onClick}
                        style={{ display: 'block', cursor: hover ? 'pointer' : 'default' }} />
                    {hover && (
                        <Paper ref={tooltipRef} elevation={6} sx={{ position: 'absolute', width: TOOLTIP_WIDTH, p: 1, pointerEvents: 'none' }}>
                            <PresentSummary present={hover} />
                        </Paper>
                    )}
                    {/* RF4: the pod's letter to Santa, unrolled over the scene */}
                    {data.selected && <SantacrashLetter data={data} onClose={closeLetter} />}
                </Box>
            </Box>
            <SantacrashLegend presents={data.presents.values()} />
        </Box>
        </>
    )
}
