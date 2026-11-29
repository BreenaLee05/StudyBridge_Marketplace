import express from "express";
import cors from "cors";

const app = express();

app.use(cors());
app.use(express.json());

app.post('/calculate-cost', (req, res) => {
    const { agreedRate, durationMinutes } = req.body ?? {};

    // Reject non-numeric agreedRate
    if (
        typeof agreedRate !== 'number' ||
        !Number.isFinite(agreedRate)
    ) {
        return res.status(400).json({
            message: 'agreedRate must be a valid number.'
        });
    }

    // Reject non-positive agreedRate
    if (agreedRate <= 0) {
        return res.status(400).json({
            message: 'agreedRate must be greater than zero.'
        });
    }

    // Reject non-numeric durationMinutes
    if (
        typeof durationMinutes !== 'number' ||
        !Number.isFinite(durationMinutes)
    ) {
        return res.status(400).json({
            message: 'durationMinutes must be a valid number.'
        });
    }

    // Reject out of range durationMinutes
    if (durationMinutes < 30 || durationMinutes > 180) {
        return res.status(400).json({
            message: 'durationMinutes must be between 30 and 180.'
        });
    }

    // Calculate using full-precision intermediate values
    const subtotal = agreedRate * (durationMinutes / 60);
    const platformFee = subtotal * 0.10;
    const total = subtotal + platformFee;

    // 4. Round only when returning the results
    const roundToTwoDecimals = value =>
        Math.round((value + Number.EPSILON) * 100) / 100;

    return res.status(200).json({
        subtotal: roundToTwoDecimals(subtotal),
        platformFee: roundToTwoDecimals(platformFee),
        total: roundToTwoDecimals(total)
    });
});
const PORT = process.env.PORT || 8090;

app.listen(PORT, () => {
    console.log(`Listening on ${PORT}`);
});


/**
 * Test:
 * 
 * https://session-cost-service-545190473269.australia-southeast1.run.app/calculate-cost \
  -H "Content-Type: application/json" \
  -d '{"agreedRate":40,"durationMinutes":90}'
 * 
 */