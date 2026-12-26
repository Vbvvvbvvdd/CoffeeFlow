function validateOrder(body) {
    const { customer_name, phone, items } = body || {};
    const name = typeof customer_name === "string" ? customer_name.trim() : "";
    const digits = typeof phone === "string" ? phone.replace(/[\s()-]/g, "") : "";

    if (name.length < 2 || name.length > 50) {
        return { error: "Ім'я має містити від 2 до 50 символів" };
    }

    if (!/^(\+38)?0\d{9}$/.test(digits)) {
        return { error: "Некоректний номер телефону (приклад: 0991234567)" };
    }

    if (!Array.isArray(items) || items.length === 0) {
        return { error: "Кошик порожній" };
    }

    const valid = items.every(
        (item) =>
            Number.isInteger(item?.product_id) &&
            Number.isInteger(item?.quantity) &&
            item.product_id > 0 &&
            item.quantity > 0 &&
            item.quantity <= 100
    );

    if (!valid) {
        return { error: "Некоректні дані товару" };
    }

    return { order: { customer_name: name, phone: digits, items } };
}

function calcTotal(lines) {
    const kopiyky = lines.reduce(
        (sum, line) => sum + Math.round(Number(line.price) * 100) * line.quantity,
        0
    );

    return kopiyky / 100;
}

module.exports = { validateOrder, calcTotal };
