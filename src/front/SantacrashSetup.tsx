import React, { useState } from 'react'
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Switch } from '@mui/material'
import { ISetupProps } from '@kwirthmagnify/kwirth-common-front'
import { ISantacrashConfig, SantacrashConfig, SantacrashInstanceConfig } from './SantacrashConfig'
import { Present } from './icons'
import { unlock } from './Sound'

const SantacrashIcon = <Present />

/** The content has a fixed size; the dialog follows it. */
const CONTENT_WIDTH = 320
const CONTENT_HEIGHT = 150

/**
 * The settings: Snow, Animation, Sound. The same dialog on Start (the core's setup) and from the tab's ⋮ menu.
 * `onClose` gets the new settings on OK, undefined on Cancel.
 */
const SantacrashSettingsDialog: React.FC<{ config: ISantacrashConfig; onClose: (config: ISantacrashConfig | undefined) => void }> = (props) => {
    const [snow, setSnow] = useState(props.config.snow)
    const [motion, setMotion] = useState(props.config.motion)
    const [sound, setSound] = useState(props.config.sound)

    const ok = () => {
        // this click is the user's gesture the browser needs before any sound (RF8)
        if (sound) unlock()
        props.onClose({ snow, motion, sound })
    }

    return (
        <Dialog open={true} maxWidth={false}>
            <DialogTitle>Santa Crash settings</DialogTitle>
            <DialogContent sx={{ overflow: 'hidden' }}>
                <Box sx={{ width: CONTENT_WIDTH, height: CONTENT_HEIGHT, display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <FormControlLabel sx={{ ml: 0 }} control={<Switch checked={snow} onChange={(e) => setSnow(e.target.checked)} />} label='Snow' />
                    <FormControlLabel sx={{ ml: 0 }} control={<Switch checked={motion} onChange={(e) => setMotion(e.target.checked)} />} label='Animation' />
                    <FormControlLabel sx={{ ml: 0 }} control={<Switch checked={sound} onChange={(e) => setSound(e.target.checked)} />} label='Sound' />
                </Box>
            </DialogContent>
            <DialogActions>
                <Button variant='contained' onClick={ok}>OK</Button>
                <Button onClick={() => props.onClose(undefined)}>Cancel</Button>
            </DialogActions>
        </Dialog>
    )
}

const SantacrashSetup: React.FC<ISetupProps> = (props: ISetupProps) => {
    const instanceConfig: SantacrashInstanceConfig = props.setupConfig?.channelInstanceConfig || new SantacrashInstanceConfig()
    const config: SantacrashConfig = props.setupConfig?.channelConfig || new SantacrashConfig()

    const closed = (changed: ISantacrashConfig | undefined) => {
        if (changed) {
            Object.assign(config, changed)
            props.onChannelSetupClosed(props.channel, { channelId: props.channel.channelId, channelConfig: config, channelInstanceConfig: instanceConfig }, true, false)
        }
        else props.onChannelSetupClosed(props.channel, { channelId: props.channel.channelId, channelConfig: undefined, channelInstanceConfig: undefined }, false, false)
    }

    return <SantacrashSettingsDialog config={config} onClose={closed} />
}

export { SantacrashSetup, SantacrashSettingsDialog, SantacrashIcon }
