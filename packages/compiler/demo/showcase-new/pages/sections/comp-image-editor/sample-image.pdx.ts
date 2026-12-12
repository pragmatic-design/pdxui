/**
 * The demo's photo, a 1200 × 800 landscape drawn on a canvas, so the showcase needs no binary file:
 * a sky, a sun, two ranges of hills and a lake, with a grid of fence posts a crop can be lined up on.
 */
export function sampleImage(): Promise<Blob> {
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 800;
    const g = canvas.getContext('2d')!;

    const sky = g.createLinearGradient(0, 0, 0, 520);
    sky.addColorStop(0, '#3b6fb6');
    sky.addColorStop(1, '#f2c48d');
    g.fillStyle = sky;
    g.fillRect(0, 0, 1200, 520);

    g.fillStyle = '#ffd35c';
    g.beginPath();
    g.arc(860, 300, 70, 0, Math.PI * 2);
    g.fill();

    const hills = (colour: string, base: number, amp: number, phase: number) => {
        g.fillStyle = colour;
        g.beginPath();
        g.moveTo(0, 800);
        for (let x = 0; x <= 1200; x += 20) g.lineTo(x, base - amp * Math.sin(x / 180 + phase) - amp * 0.4 * Math.sin(x / 61));
        g.lineTo(1200, 800);
        g.fill();
    };
    hills('#6d7f9c', 470, 60, 0.5);
    hills('#3f6b45', 560, 40, 2.1);

    const lake = g.createLinearGradient(0, 600, 0, 800);
    lake.addColorStop(0, '#5e8fc4');
    lake.addColorStop(1, '#27466e');
    g.fillStyle = lake;
    g.fillRect(0, 620, 1200, 180);

    g.fillStyle = '#4a3423';
    for (let x = 40; x < 1200; x += 90) g.fillRect(x, 585, 10, 50);
    g.fillRect(0, 600, 1200, 6);

    return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob!), 'image/png'));
}
