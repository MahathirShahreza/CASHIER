-- PRIMA HOUSEWARE — Database Schema Template (MySQL 8+, PostgreSQL 14+, SQLite 3, SQL Server)
CREATE TABLE IF NOT EXISTS products (
    id VARCHAR(64) PRIMARY KEY,
    barcode VARCHAR(100) NOT NULL,
    name VARCHAR(255) NOT NULL,
    category VARCHAR(100) NOT NULL,
    item_type VARCHAR(100),
    color VARCHAR(80),
    supplier_name VARCHAR(150),
    supplier_phone VARCHAR(60),
    supplier_origin VARCHAR(255),
    buy_price DECIMAL(14,2) DEFAULT 0,
    sell_price DECIMAL(14,2) DEFAULT 0,
    stock INT DEFAULT 0,
    min_stock INT DEFAULT 5,
    notes TEXT,
    created_at BIGINT,
    updated_at BIGINT
);

CREATE TABLE IF NOT EXISTS transactions (
    id VARCHAR(64) PRIMARY KEY,
    invoice_no VARCHAR(64) NOT NULL,
    created_at BIGINT NOT NULL,
    cashier VARCHAR(80) DEFAULT 'prima',
    customer_name VARCHAR(150),
    payment_method VARCHAR(40) DEFAULT 'Tunai',
    subtotal DECIMAL(14,2) DEFAULT 0,
    discount DECIMAL(14,2) DEFAULT 0,
    total DECIMAL(14,2) DEFAULT 0,
    total_cost DECIMAL(14,2) DEFAULT 0,
    profit DECIMAL(14,2) DEFAULT 0,
    paid DECIMAL(14,2) DEFAULT 0,
    change_amount DECIMAL(14,2) DEFAULT 0,
    status VARCHAR(30) DEFAULT 'COMPLETED'
);

CREATE TABLE IF NOT EXISTS transaction_items (
    id VARCHAR(64) PRIMARY KEY,
    transaction_id VARCHAR(64) NOT NULL,
    product_id VARCHAR(64),
    barcode VARCHAR(100),
    product_name VARCHAR(255) NOT NULL,
    qty INT NOT NULL,
    buy_price DECIMAL(14,2) DEFAULT 0,
    sell_price DECIMAL(14,2) DEFAULT 0,
    line_total DECIMAL(14,2) DEFAULT 0
);

CREATE TABLE IF NOT EXISTS stock_logs (
    id VARCHAR(64) PRIMARY KEY,
    product_id VARCHAR(64) NOT NULL,
    product_name VARCHAR(255),
    barcode VARCHAR(100),
    change_type VARCHAR(40) NOT NULL,
    qty_before INT DEFAULT 0,
    qty_change INT DEFAULT 0,
    qty_after INT DEFAULT 0,
    reason VARCHAR(255),
    actor VARCHAR(80) DEFAULT 'prima',
    created_at BIGINT NOT NULL
);
