//! Turns an app's icon into a full tile in the colours of its own logo.
//!
//! Logos that already are a plate or a disc (Spotify) spread their rim colour
//! over the whole tile. Free-standing logos (Visual Studio Code) sit on a pale
//! or dark tile, whichever they stand out from.

use image::imageops::{self, FilterType};
use image::{Rgba, RgbaImage};

type Color = [f32; 3];

const SOLID: u8 = 200;
/// Directions in which the rim is sampled.
const RAYS: usize = 72;
/// Share of the tile a free-standing logo takes up.
const LOGO_SIZE: f32 = 0.72;
const WHITE: Color = [255.0; 3];

/// Where to draw the logo and what to put behind it, from top to bottom.
struct Design {
    top: Color,
    bottom: Color,
    size: f32,
}

pub fn compose(icon: &RgbaImage) -> RgbaImage {
    let side = icon.width().max(icon.height());
    let Some(logo) = trim(icon) else {
        return icon.clone();
    };
    let (logo, design) = match plate(&logo) {
        Some(design) => (without_edge(&logo), design),
        None => {
            let design = free_standing(&logo);
            (logo, design)
        }
    };

    let longest = logo.width().max(logo.height()) as f32;
    let scale = side as f32 * design.size / longest;
    let width = (logo.width() as f32 * scale).round().max(1.0) as u32;
    let height = (logo.height() as f32 * scale).round().max(1.0) as u32;
    let logo = imageops::resize(&premultiplied(&logo), width, height, FilterType::CatmullRom);
    let left = (i64::from(side) - i64::from(width)) / 2;
    let top = (i64::from(side) - i64::from(height)) / 2;

    RgbaImage::from_fn(side, side, |x, y| {
        let back = mix(design.top, design.bottom, y as f32 / side as f32);
        let (u, v) = (i64::from(x) - left, i64::from(y) - top);
        let inside = u >= 0 && v >= 0 && u < i64::from(width) && v < i64::from(height);
        let front = if inside {
            logo.get_pixel(u as u32, v as u32).0
        } else {
            [0; 4]
        };
        let rest = 1.0 - f32::from(front[3]) / 255.0;
        let blend = |i: usize| (f32::from(front[i]) + back[i] * rest).round() as u8;
        Rgba([blend(0), blend(1), blend(2), 255])
    })
}

/// Cuts off the empty margin, or nothing if the icon is empty.
fn trim(icon: &RgbaImage) -> Option<RgbaImage> {
    let (mut left, mut top, mut right, mut bottom) = (u32::MAX, u32::MAX, 0, 0);
    for (x, y, pixel) in icon.enumerate_pixels() {
        if pixel[3] > 40 {
            left = left.min(x);
            top = top.min(y);
            right = right.max(x);
            bottom = bottom.max(y);
        }
    }
    (left <= right)
        .then(|| imageops::crop_imm(icon, left, top, right - left + 1, bottom - top + 1).to_image())
}

/// The design for a logo that has a background of its own.
fn plate(logo: &RgbaImage) -> Option<Design> {
    let (width, height) = (logo.width() as f32, logo.height() as f32);
    let solid = logo.pixels().filter(|pixel| pixel[3] >= SOLID).count() as f32;
    let coverage = solid / (width * height);
    let ratio = width / height;
    // A disc covers 0.785 of its square, a rounded square nearly everything.
    let disc = (0.74..0.82).contains(&coverage);
    let square = coverage > 0.9;
    if !(disc || square) || !(0.88..=1.14).contains(&ratio) {
        return None;
    }

    let rim: Vec<(f32, Color)> = (0..RAYS).filter_map(|ray| rim_color(logo, ray)).collect();
    let half = |upper: bool| {
        let colors: Vec<Color> = rim
            .iter()
            .filter(|(y, _)| (*y < 0.5) == upper)
            .map(|(_, color)| *color)
            .collect();
        median(&colors)
    };
    let (top, bottom) = (half(true)?, half(false)?);
    let alike = rim
        .iter()
        .filter(|(y, color)| distance(*color, mix(top, bottom, *y)) < 60.0)
        .count();
    // Only the corners of a square have to be filled, so any rim will do.
    (square || alike as f32 >= RAYS as f32 * 0.75).then_some(Design {
        top,
        bottom,
        // Slightly too large, so soft edges and rounded corners end up outside.
        size: if square { 1.05 } else { 1.0 },
    })
}

/// Relative height and colour of the logo just inside its edge.
fn rim_color(logo: &RgbaImage, ray: usize) -> Option<(f32, Color)> {
    let angle = ray as f32 / RAYS as f32 * std::f32::consts::TAU;
    let (sin, cos) = angle.sin_cos();
    let (w, h) = (logo.width() as f32 - 1.0, logo.height() as f32 - 1.0);
    let at = |reach: f32| {
        let (x, y) = (0.5 + cos * reach, 0.5 + sin * reach);
        ((0.0..=1.0).contains(&x) && (0.0..=1.0).contains(&y))
            .then(|| (y, *logo.get_pixel((x * w) as u32, (y * h) as u32)))
    };
    let edge = (0..72)
        .rev()
        .map(|step| step as f32 / 100.0)
        .find(|reach| at(*reach).is_some_and(|(_, pixel)| pixel[3] >= SOLID))?;
    at((edge - 0.04).max(0.0)).map(|(y, pixel)| (y, color(pixel)))
}

fn free_standing(logo: &RgbaImage) -> Design {
    let mut total = 0.0;
    let mut light = 0.0;
    let mut tint = [0.0; 3];
    let mut weight = 0.0;
    for pixel in logo.pixels().filter(|pixel| pixel[3] >= SOLID) {
        let color = color(*pixel);
        total += 1.0;
        if brightness(color) > 200.0 && saturation(color) < 40.0 {
            light += 1.0;
        }
        let strength = saturation(color);
        weight += strength;
        for (sum, channel) in tint.iter_mut().zip(color) {
            *sum += channel * strength;
        }
    }
    // Nearly no colour at all: stay neutral.
    let tint = if weight > total * 12.0 {
        tint.map(|sum| sum / weight)
    } else {
        [120.0, 128.0, 140.0]
    };
    let (top, bottom) = if light > total * 0.6 {
        (
            mix(tint, [58.0, 60.0, 68.0], 0.82),
            mix(tint, [20.0, 21.0, 25.0], 0.88),
        )
    } else {
        (mix(tint, WHITE, 0.94), mix(tint, WHITE, 0.66))
    };
    Design {
        top,
        bottom,
        size: LOGO_SIZE,
    }
}

/// Fades out the outermost pixels, which often are a darker outline that would
/// show up as a ring on the tile.
fn without_edge(logo: &RgbaImage) -> RgbaImage {
    const REACH: i64 = 2;
    let (width, height) = (i64::from(logo.width()), i64::from(logo.height()));
    let alpha = |x: i64, y: i64| {
        if (0..width).contains(&x) && (0..height).contains(&y) {
            logo.get_pixel(x as u32, y as u32)[3]
        } else {
            0
        }
    };
    RgbaImage::from_fn(logo.width(), logo.height(), |x, y| {
        let mut pixel = *logo.get_pixel(x, y);
        let (x, y) = (i64::from(x), i64::from(y));
        pixel[3] = (-REACH..=REACH)
            .flat_map(|dy| (-REACH..=REACH).map(move |dx| (dx, dy)))
            .map(|(dx, dy)| alpha(x + dx, y + dy))
            .min()
            .unwrap_or(0);
        pixel
    })
}

/// Keeps the colour of transparent pixels out of the resized edges.
fn premultiplied(image: &RgbaImage) -> RgbaImage {
    let mut image = image.clone();
    for pixel in image.pixels_mut() {
        let alpha = u16::from(pixel[3]);
        for channel in &mut pixel.0[..3] {
            *channel = (u16::from(*channel) * alpha / 255) as u8;
        }
    }
    image
}

fn color(pixel: Rgba<u8>) -> Color {
    [pixel[0], pixel[1], pixel[2]].map(f32::from)
}

fn mix(from: Color, to: Color, amount: f32) -> Color {
    std::array::from_fn(|i| from[i] + (to[i] - from[i]) * amount)
}

fn brightness([red, green, blue]: Color) -> f32 {
    0.299 * red + 0.587 * green + 0.114 * blue
}

fn saturation(color: Color) -> f32 {
    color.into_iter().fold(0.0, f32::max) - color.into_iter().fold(255.0, f32::min)
}

fn distance(a: Color, b: Color) -> f32 {
    a.iter()
        .zip(b)
        .map(|(a, b)| (a - b).powi(2))
        .sum::<f32>()
        .sqrt()
}

/// Per channel, so a few odd samples do not matter.
fn median(colors: &[Color]) -> Option<Color> {
    (!colors.is_empty()).then(|| {
        std::array::from_fn(|i| {
            let mut channel: Vec<f32> = colors.iter().map(|color| color[i]).collect();
            channel.sort_by(f32::total_cmp);
            channel[channel.len() / 2]
        })
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    const GREEN: Rgba<u8> = Rgba([30, 215, 96, 255]);
    const CLEAR: Rgba<u8> = Rgba([0; 4]);

    #[test]
    fn a_disc_fills_the_tile_with_its_colour() {
        let disc = RgbaImage::from_fn(128, 128, |x, y| {
            let (dx, dy) = (x as f32 - 63.5, y as f32 - 63.5);
            if dx.hypot(dy) < 50.0 {
                GREEN
            } else {
                CLEAR
            }
        });
        let tile = compose(&disc);
        for (x, y) in [(0, 0), (127, 0), (0, 127), (127, 127), (64, 64)] {
            assert_eq!(*tile.get_pixel(x, y), GREEN);
        }
    }

    #[test]
    fn a_free_logo_gets_a_contrasting_tile() {
        let bar = |color| {
            RgbaImage::from_fn(
                128,
                128,
                |x, _| {
                    if (50..78).contains(&x) {
                        color
                    } else {
                        CLEAR
                    }
                },
            )
        };
        let corner = |icon: &RgbaImage| brightness(color(*compose(icon).get_pixel(0, 64)));
        assert!(corner(&bar(GREEN)) > 200.0);
        assert!(corner(&bar(Rgba([255; 4]))) < 100.0);
    }

    #[test]
    fn an_empty_icon_stays_empty() {
        let empty = RgbaImage::new(16, 16);
        assert_eq!(compose(&empty), empty);
    }
}
