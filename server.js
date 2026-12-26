require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { Pool } = require("pg");
const { validateOrder, calcTotal } = require("./order");

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());

const pool = new Pool({
    user: process.env.DB_USER || "postgres",
    host: process.env.DB_HOST || "localhost",
    database: process.env.DB_NAME || "coffeeflow",
    password: process.env.DB_PASSWORD,
    port: Number(process.env.DB_PORT) || 5432
});

app.get("/", (req, res) => {
    res.json({
        message: "CoffeeFlow API працює"
    });
});

app.get("/api/categories", async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT * FROM categories ORDER BY id"
        );

        res.json(result.rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({
            error: "Помилка бази даних"
        });
    }
});

app.get("/api/products", async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT * FROM products ORDER BY id"
        );

        res.json(result.rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({
            error: "Помилка бази даних"
        });
    }
});

app.get("/api/products/:id", async (req, res) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                error: "Некоректний ID товару"
            });
        }

        const result = await pool.query(
            "SELECT * FROM products WHERE id = $1",
            [id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                error: "Товар не знайдено"
            });
        }

        res.json(result.rows[0]);
    } catch (error) {
        console.error(error);
        res.status(500).json({
            error: "Помилка бази даних"
        });
    }
});

app.post("/api/orders", async (req, res) => {
    const { error, order } = validateOrder(req.body);

    if (error) {
        return res.status(400).json({ error });
    }

    let client;

    try {
        client = await pool.connect();
        await client.query("BEGIN");

        const lines = [];

        for (const item of order.items) {
            const product = await client.query(
                "SELECT price FROM products WHERE id = $1 AND available = TRUE",
                [item.product_id]
            );

            if (product.rows.length === 0) {
                await client.query("ROLLBACK");
                return res.status(400).json({
                    error: "Товар не знайдено або він недоступний"
                });
            }

            lines.push({ ...item, price: product.rows[0].price });
        }

        const result = await client.query(
            `INSERT INTO orders (customer_name, phone, total)
             VALUES ($1, $2, $3)
             RETURNING *`,
            [order.customer_name, order.phone, calcTotal(lines)]
        );

        for (const line of lines) {
            await client.query(
                `INSERT INTO order_items (order_id, product_id, quantity)
                 VALUES ($1, $2, $3)`,
                [result.rows[0].id, line.product_id, line.quantity]
            );
        }

        await client.query("COMMIT");
        res.status(201).json(result.rows[0]);

    } catch (error) {
        if (client) await client.query("ROLLBACK").catch(() => {});
        console.error(error);
        res.status(500).json({
            error: "Помилка створення замовлення"
        });
    } finally {
        if (client) client.release();
    }
});

app.get("/api/orders", async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT * FROM orders ORDER BY id DESC"
        );

        res.json(result.rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({
            error: "Помилка бази даних"
        });
    }
});

app.patch("/api/orders/:id", async (req, res) => {
    const id = Number(req.params.id);
    const { status } = req.body;

    const allowedStatuses = [
        "new",
        "processing",
        "completed",
        "cancelled"
    ];

    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({
            error: "Некоректний ID замовлення"
        });
    }

    if (!allowedStatuses.includes(status)) {
        return res.status(400).json({
            error: "Некоректний статус замовлення"
        });
    }

    try {
        const result = await pool.query(
            `UPDATE orders
             SET status = $1
             WHERE id = $2
             RETURNING *`,
            [status, id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                error: "Замовлення не знайдено"
            });
        }

        res.json(result.rows[0]);

    } catch (error) {
        console.error(error);
        res.status(500).json({
            error: "Помилка бази даних"
        });
    }
});

app.listen(PORT, () => {
    console.log(
        "CoffeeFlow API запущено: http://localhost:" + PORT
    );
});