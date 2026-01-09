const { connectDB } = require('../config/database');

// Generic database operations
class DBUtils {
    constructor() {
        this.db = null;
    }
    
    async init() {
        if (!this.db) {
            this.db = await connectDB();
        }
        return this.db;
    }
    
    // Get all records with pagination
    async getAll(table, options = {}) {
        await this.init();
        
        const {
            where = {},
            orderBy = 'id',
            order = 'ASC',
            limit = 100,
            offset = 0
        } = options;
        
        let query = `SELECT * FROM ${table}`;
        const params = [];
        
        const whereConditions = Object.keys(where);
        if (whereConditions.length > 0) {
            query += ' WHERE ' + whereConditions.map(key => {
                params.push(where[key]);
                return `${key} = ?`;
            }).join(' AND ');
        }
        
        query += ` ORDER BY ${orderBy} ${order} LIMIT ? OFFSET ?`;
        params.push(limit, offset);
        
        return await this.db.all(query, params);
    }
    
    // Get single record by ID
    async getById(table, id) {
        await this.init();
        return await this.db.get(`SELECT * FROM ${table} WHERE id = ?`, [id]);
    }
    
    // Insert record
    async insert(table, data) {
        await this.init();
        
        const keys = Object.keys(data);
        const values = Object.values(data);
        const placeholders = keys.map(() => '?').join(', ');
        
        const query = `INSERT INTO ${table} (${keys.join(', ')}) VALUES (${placeholders})`;
        const result = await this.db.run(query, values);
        
        return {
            id: result.lastID,
            ...data
        };
    }
    
    // Update record
    async update(table, id, data) {
        await this.init();
        
        const updates = Object.keys(data).map(key => `${key} = ?`).join(', ');
        const values = Object.values(data);
        values.push(id);
        
        const query = `UPDATE ${table} SET ${updates} WHERE id = ?`;
        await this.db.run(query, values);
        
        return await this.getById(table, id);
    }
    
    // Delete record
    async delete(table, id) {
        await this.init();
        return await this.db.run(`DELETE FROM ${table} WHERE id = ?`, [id]);
    }
    
    // Execute custom query
    async query(sql, params = []) {
        await this.init();
        return await this.db.all(sql, params);
    }
    
    // Execute custom query for single result
    async queryOne(sql, params = []) {
        await this.init();
        return await this.db.get(sql, params);
    }
    
    // Get count
    async count(table, where = {}) {
        await this.init();
        
        let query = `SELECT COUNT(*) as count FROM ${table}`;
        const params = [];
        
        const whereConditions = Object.keys(where);
        if (whereConditions.length > 0) {
            query += ' WHERE ' + whereConditions.map(key => {
                params.push(where[key]);
                return `${key} = ?`;
            }).join(' AND ');
        }
        
        const result = await this.db.get(query, params);
        return result.count;
    }
}

// Export singleton instance
module.exports = new DBUtils();