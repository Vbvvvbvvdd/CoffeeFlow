const test = require("node:test");
const assert = require("node:assert");
const { validateOrder, calcTotal } = require("./order");

const ok = {
    customer_name: "Тест",
    phone: "0991234567",
    items: [{ product_id: 1, quantity: 2 }]
};

test("сума рахується за цінами з бази", () => {
    assert.strictEqual(
        calcTotal([{ price: "45.00", quantity: 2 }, { price: "65.00", quantity: 1 }]),
        155
    );
});

test("коректне замовлення приймається", () => {
    assert.ok(validateOrder(ok).order);
});

test("телефон з літерами відхиляється", () => {
    assert.ok(validateOrder({ ...ok, phone: "abc" }).error);
});

test("порожнє замовлення відхиляється", () => {
    assert.ok(validateOrder({ ...ok, items: [] }).error);
    assert.ok(validateOrder(undefined).error);
});
