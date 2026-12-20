/*
    The art is SVG written by code (PLAN §2). Each SVG is rasterized ONCE per size into an image and then drawn
    with drawImage: the vector is redrawn only when the tab changes size, never per frame.
*/

const cache = new Map<string, HTMLImageElement>()

/** Number for an SVG attribute: one decimal is plenty and keeps the strings short. */
export const n = (value: number): string => (Math.round(value * 10) / 10).toString()

/**
 * The SVG as an image of width x height device pixels; undefined until the browser has decoded it (the next
 * frame draws it). The root `<svg ` gets the size, so the viewBox is scaled by the browser, sharp at any size.
 */
export const svgImage = (svg: string, width: number, height: number): HTMLImageElement | undefined => {
    const w = Math.max(1, Math.round(width))
    const h = Math.max(1, Math.round(height))
    const key = `${w}x${h}|${svg}`
    let image = cache.get(key)
    if (!image) {
        image = new Image()
        image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.replace('<svg ', `<svg width="${w}" height="${h}" `))}`
        cache.set(key, image)
    }
    return image.complete && image.naturalWidth > 0 ? image : undefined
}

/** Drops every raster: called on resize, when every size changes at once. */
export const clearSvgImages = (): void => cache.clear()
