import React from 'react'
import { Box, Typography } from '@mui/material'
import { EPresentState, IPresent } from '../common/SantacrashTypes'
import { STATE_TEXT } from './Presents'
import { presentSvg } from './scene/art/Present'

/*
    The legend under the scene: the ten states, grouped as the counter (D14), each with its present, its name and
    how many pods are in it now; the ones with none are dimmed.
*/

const GROUPS: [string, EPresentState[]][] = [
    ['🎁', [EPresentState.Wrapped, EPresentState.Opened]],
    ['⏳', [EPresentState.Wrapping, EPresentState.Untied, EPresentState.Fading]],
    ['💥', [EPresentState.Falling, EPresentState.Broken, EPresentState.Burst, EPresentState.Empty, EPresentState.Coal]],
]

const ICON_SIZE = 22

/** The drawing of each state, as an image the browser can show (built once). */
const ICONS = new Map<EPresentState, string>(Object.values(EPresentState).map(state =>
    [state, `data:image/svg+xml;charset=utf-8,${encodeURIComponent(presentSvg(state, 0, 0))}`]))

export const SantacrashLegend: React.FC<{ presents: Iterable<IPresent> }> = ({ presents }) => {
    const counts = new Map<EPresentState, number>()
    for (const p of presents) counts.set(p.state, (counts.get(p.state) ?? 0) + 1)

    return (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: 3, rowGap: 0.5, px: 2, py: 0.75, borderTop: 1, borderColor: 'divider' }}>
            {GROUPS.map(([mark, states]) => (
                <Box key={mark} sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <Typography variant='body2' sx={{ lineHeight: 1 }}>{mark}</Typography>
                    {states.map(state => {
                        const count = counts.get(state) ?? 0
                        return (
                            <Box key={state} sx={{ display: 'flex', alignItems: 'center', gap: 0.5, opacity: count ? 1 : 0.4 }}>
                                <img src={ICONS.get(state)} width={ICON_SIZE} height={ICON_SIZE} alt='' style={{ display: 'block' }} />
                                <Typography variant='caption' sx={{ lineHeight: 1 }}>{STATE_TEXT[state]}</Typography>
                                <Typography variant='caption' sx={{ lineHeight: 1, fontWeight: 'bold' }}>{count}</Typography>
                            </Box>
                        )
                    })}
                </Box>
            ))}
        </Box>
    )
}
