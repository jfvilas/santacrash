import React from 'react'
import { Box, CircularProgress, IconButton, Typography } from '@mui/material'
import { Close } from '@mui/icons-material'
import { EPresentState, IPresent } from '../common/SantacrashTypes'
import { ISantacrashData } from './SantacrashData'
import { ageOf } from './Presents'

/*
    RF4 as a letter to Santa: clicking a present unrolls a parchment over the scene, written by the pod to Santa
    Claus in Lapland. A greeting and one sentence for its state, then its real containers and events, signed by
    the pod. Closed with its X or a click outside it.
*/

/** The content has a fixed size: the parchment does not jump when the detail arrives. */
const LETTER_WIDTH = 540
const LETTER_HEIGHT = 'min(600px, 88%)'
const HANDWRITING = '"Segoe Script", "Bradley Hand", "Brush Script MT", "Comic Sans MS", cursive'
const INK = '#3b2412'

/** What the pod tells Santa, by state. */
const SENTENCE: Record<EPresentState, (p: IPresent) => string> = {
    [EPresentState.Wrapped]: () => "I'm wrapped and ready on your sleigh. Everything is fine here!",
    [EPresentState.Opened]: () => "My job is done: I've been opened and enjoyed.",
    [EPresentState.Wrapping]: () => 'The elves are still wrapping me: I have not started yet.',
    [EPresentState.Untied]: () => "I'm running, but my ribbon came loose: I'm not ready yet.",
    [EPresentState.Falling]: (p) => `I keep falling off the sleigh: I've crashed ${p.restarts} ${p.restarts === 1 ? 'time' : 'times'}.`,
    [EPresentState.Broken]: () => "I'm broken and I can't get going.",
    [EPresentState.Burst]: (p) => `I ran out of memory and burst (${p.restarts} ${p.restarts === 1 ? 'restart' : 'restarts'}).`,
    [EPresentState.Empty]: () => 'My box is empty: my image cannot be pulled.',
    [EPresentState.Fading]: () => "I'm leaving the sleigh: I'm being terminated.",
    [EPresentState.Coal]: () => 'Nobody knows how I am... I might be a lump of coal.',
}

const Line: React.FC<{ children: React.ReactNode; muted?: boolean }> = ({ children, muted }) => (
    <Typography sx={{ fontFamily: HANDWRITING, color: muted ? 'rgba(59, 36, 18, 0.7)' : INK, fontSize: 15, lineHeight: 1.45 }}>{children}</Typography>
)

export const SantacrashLetter: React.FC<{ data: ISantacrashData; onClose: () => void }> = ({ data, onClose }) => {
    const key = data.selected ?? ''
    const present = data.presents.get(key)
    const detail = data.detail
    const name = present?.name ?? detail?.name ?? key.split('/')[1] ?? key
    const namespace = present?.namespace ?? detail?.namespace ?? key.split('/')[0] ?? ''

    return (
        // the backdrop: the scene goes on behind it, darkened; a click on it closes the letter
        <Box onClick={onClose} sx={{ position: 'absolute', inset: 0, background: 'rgba(8, 12, 30, 0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2 }}>
            <Box data-testid='santacrash-letter' onClick={(e) => e.stopPropagation()} sx={{
                position: 'relative', width: LETTER_WIDTH, maxWidth: '92%', height: LETTER_HEIGHT, display: 'flex', flexDirection: 'column',
                // the parchment: aged paper, darker at the edges, with a roll at the top and at the bottom
                background: 'radial-gradient(ellipse at center, #fbf1d6 0%, #f1dfae 70%, #dcc07f 100%)',
                boxShadow: '0 10px 40px rgba(0, 0, 0, 0.55), inset 0 0 40px rgba(140, 100, 40, 0.35)',
                borderRadius: '6px',
                '&::before, &::after': {
                    content: '""', position: 'absolute', left: -10, right: -10, height: 22, borderRadius: '11px',
                    background: 'linear-gradient(180deg, #e8cf92 0%, #c9a45a 50%, #a9823d 100%)',
                    boxShadow: '0 3px 6px rgba(0, 0, 0, 0.35)',
                },
                '&::before': { top: -11 },
                '&::after': { bottom: -11 },
            }}>
                <IconButton size='small' aria-label='Close letter' onClick={onClose} sx={{ position: 'absolute', top: 16, right: 10, color: INK }}>
                    <Close fontSize='small' />
                </IconButton>
                <Box sx={{ flex: 1, overflowY: 'auto', px: 5, pt: 4, pb: 4 }}>
                    <Line muted>To: Santa Claus · Lapland, North Pole</Line>
                    <Line muted>From: {name} ({namespace}){present?.owner ? ` · ${present.owner}` : ''}</Line>
                    <Box sx={{ height: 14 }} />
                    <Line>Dear Santa,</Line>
                    {present
                        ? <Line>{SENTENCE[present.state](present)}{present.reason ? ` (${present.reason})` : ''}</Line>
                        : <Line>I'm not on your sleigh any more: I've been deleted.</Line>}
                    <Box sx={{ height: 14 }} />
                    {!detail && (
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                            <CircularProgress size={18} sx={{ color: INK }} />
                            <Line muted>The rest of my letter is on its way...</Line>
                        </Box>
                    )}
                    {detail && (
                        <>
                            <Line>My containers:</Line>
                            {detail.containers.map(c => (
                                <Line key={`${c.init}-${c.name}`}>
                                    {'• '}{c.name}{c.init ? ' (init)' : ''} — {[
                                        c.state,
                                        c.reason,
                                        c.exitCode !== undefined ? `exit ${c.exitCode}` : '',
                                        c.ready ? 'ready' : 'not ready',
                                        `${c.restarts} restarts`,
                                    ].filter(Boolean).join(', ')}
                                </Line>
                            ))}
                            <Box sx={{ height: 10 }} />
                            <Line>What happened lately:</Line>
                            {detail.events.length === 0 && <Line muted>• Nothing worth telling.</Line>}
                            {detail.events.map((ev, i) => (
                                <Box key={i} sx={{ color: ev.type === 'Warning' ? '#9b1b1b' : INK }}>
                                    <Typography sx={{ fontFamily: HANDWRITING, fontSize: 15, lineHeight: 1.45, color: 'inherit' }}>
                                        {'• '}{ev.time ? `${ageOf(ev.time)} ago — ` : ''}{ev.type === 'Warning' ? 'Warning ' : ''}{ev.reason}: {ev.message}
                                    </Typography>
                                </Box>
                            ))}
                        </>
                    )}
                    <Box sx={{ height: 18 }} />
                    <Line>Yours,</Line>
                    <Line>{name}</Line>
                </Box>
            </Box>
        </Box>
    )
}
