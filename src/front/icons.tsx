import React from 'react'
import { SvgIcon, SvgIconProps } from '@mui/material'

/*
    The icon that identifies this plugin: a red present with a golden ribbon. It lives HERE, not in the kwirth icon
    barrel: a plugin only gets from `@mui/icons-material` what the core's barrel exports at runtime, and an icon
    missing there arrives as undefined and takes the whole tab down. `SvgIcon` comes from `@mui/material`.

    ⚠️ The SAME drawing and colours are declared as raw SVG in the `icon` field of package.json, which is the one
    the core paints (managers, marketplace). If one changes, change the other.
*/
const BOX = 'M3 11h18v10H3z'
const LID = 'M2 7h20v4H2z'
const RIBBON = 'M11 7h2v14h-2z'
const BOW = 'M12 7C11 4.5 8.5 2.5 6.8 3.6 5.4 4.6 7 7 12 7zM12 7c1-2.5 3.5-4.5 5.2-3.4C18.6 4.6 17 7 12 7z'

export const Present = (props: SvgIconProps) => (
    <SvgIcon {...props}>
        <path d={BOX} fill='#d62828' />
        <path d={LID} fill='#b51f1f' />
        <path d={RIBBON} fill='#f2c14e' />
        <path d={BOW} fill='#f2c14e' />
    </SvgIcon>
)
