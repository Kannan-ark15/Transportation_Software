const pool = require('../config/database');

class ProductModel {
    static async create(productData) {
        const { product_name, measuring_unit, clotted_price } = productData;
        const productSubType = String(productData.product_sub_type || '').trim() || null;
        const query = `
            INSERT INTO products (product_name, product_sub_type, measuring_unit, clotted_price)
            VALUES ($1, $2, $3, $4)
            RETURNING *
        `;
        const result = await pool.query(query, [
            product_name,
            productSubType,
            measuring_unit,
            Number(clotted_price) || 0,
        ]);
        return result.rows[0];
    }

    static async findAll() {
        const query = 'SELECT * FROM products ORDER BY created_at DESC';
        const result = await pool.query(query);
        return result.rows;
    }

    static async findById(id) {
        const query = 'SELECT * FROM products WHERE id = $1';
        const result = await pool.query(query, [id]);
        return result.rows[0];
    }

    static async update(id, productData) {
        const { product_name, measuring_unit, clotted_price } = productData;
        const productSubType = String(productData.product_sub_type || '').trim() || null;
        const query = `
            UPDATE products 
            SET product_name = $1, product_sub_type = $2, measuring_unit = $3, clotted_price = $4
            WHERE id = $5
            RETURNING *
        `;
        const result = await pool.query(query, [
            product_name,
            productSubType,
            measuring_unit,
            Number(clotted_price) || 0,
            id
        ]);
        return result.rows[0];
    }

    static async delete(id) {
        const query = 'DELETE FROM products WHERE id = $1 RETURNING *';
        const result = await pool.query(query, [id]);
        return result.rows[0];
    }

    static async existsByName(product_name, excludeId = null) {
        let query = 'SELECT id FROM products WHERE product_name = $1';
        const values = [product_name];
        if (excludeId) {
            query += ' AND id != $2';
            values.push(excludeId);
        }
        const result = await pool.query(query, values);
        return result.rows.length > 0;
    }
}

module.exports = ProductModel;
