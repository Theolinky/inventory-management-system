// Inventory Management System - Main Application Logic

class InventoryApp {
    constructor() {
        this.items = JSON.parse(localStorage.getItem('items')) || [];
        this.transactions = JSON.parse(localStorage.getItem('transactions')) || [];
        this.init();
    }

    // Initialize the app
    init() {
        this.setupEventListeners();
        this.loadCategoriesDropdown();
        this.updateStockOperationSelects();
        this.renderDashboard();
    }

    // Setup Event Listeners
    setupEventListeners() {
        // Navigation
        document.querySelectorAll('[data-page]').forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const page = link.getAttribute('data-page');
                this.switchPage(page);
            });
        });

        // Register Form
        document.getElementById('registerForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.registerItem();
        });

        // Stock Operations
        document.getElementById('stockInForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.stockIn();
        });

        document.getElementById('stockOutForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.stockOut();
        });

        // Items Page Filters
        document.getElementById('searchInput').addEventListener('input', () => this.filterItems());
        document.getElementById('categoryFilter').addEventListener('change', () => this.filterItems());
        document.getElementById('clearFiltersBtn').addEventListener('click', () => this.clearFilters());
    }

    // Switch between pages
    switchPage(page) {
        // Hide all pages
        document.querySelectorAll('.page-content').forEach(p => p.classList.remove('active'));

        // Show selected page
        const pageMap = {
            'dashboard': 'dashboard-page',
            'items': 'items-page',
            'register': 'register-page',
            'stock-operations': 'stock-operations-page',
            'alerts': 'alerts-page'
        };

        const pageId = pageMap[page];
        if (pageId) {
            document.getElementById(pageId).classList.add('active');
            
            // Update navbar active state
            document.querySelectorAll('[data-page]').forEach(link => {
                link.classList.remove('active');
            });
            document.querySelector(`[data-page="${page}"]`).classList.add('active');

            // Render page-specific content
            if (page === 'dashboard') this.renderDashboard();
            if (page === 'items') this.renderItemsTable();
            if (page === 'alerts') this.renderAlertsPage();
        }
    }

    // ITEM REGISTRATION
    registerItem() {
        const itemCode = document.getElementById('itemCode').value.trim();
        const itemName = document.getElementById('itemName').value.trim();
        const category = document.getElementById('category').value.trim();
        const description = document.getElementById('description').value.trim();
        const costPrice = parseFloat(document.getElementById('costPrice').value);
        const sellingPrice = parseFloat(document.getElementById('sellingPrice').value);
        const stockQuantity = parseInt(document.getElementById('stockQuantity').value);
        const reorderLevel = parseInt(document.getElementById('reorderLevel').value);

        // Validation
        if (!itemCode || !itemName || !category || !costPrice || !sellingPrice || !stockQuantity || !reorderLevel) {
            this.showAlert('Please fill in all required fields', 'danger');
            return;
        }

        // Check duplicate item code
        if (this.items.some(item => item.code === itemCode)) {
            this.showAlert('Item code already exists!', 'danger');
            return;
        }

        if (sellingPrice <= costPrice) {
            this.showAlert('Selling price must be higher than cost price', 'danger');
            return;
        }

        // Create new item
        const newItem = {
            id: Date.now(),
            code: itemCode,
            name: itemName,
            category: category,
            description: description,
            costPrice: costPrice,
            sellingPrice: sellingPrice,
            stock: stockQuantity,
            reorderLevel: reorderLevel,
            createdAt: new Date().toLocaleString()
        };

        this.items.push(newItem);
        this.saveData();
        this.showAlert(`Item "${itemName}" registered successfully!`, 'success');
        document.getElementById('registerForm').reset();
        this.loadCategoriesDropdown();
        this.updateStockOperationSelects();
    }

    // STOCK OPERATIONS
    stockIn() {
        const itemId = parseInt(document.getElementById('stockInItem').value);
        const quantity = parseInt(document.getElementById('stockInQuantity').value);
        const notes = document.getElementById('stockInNotes').value.trim();

        if (!itemId || !quantity || quantity <= 0) {
            this.showAlert('Please select an item and enter a valid quantity', 'danger');
            return;
        }

        const item = this.items.find(i => i.id === itemId);
        if (!item) {
            this.showAlert('Item not found', 'danger');
            return;
        }

        item.stock += quantity;
        this.recordTransaction('IN', item.code, item.name, quantity, notes);
        this.saveData();
        this.showAlert(`Added ${quantity} units of ${item.name}`, 'success');
        document.getElementById('stockInForm').reset();
        this.updateStockOperationSelects();
    }

    stockOut() {
        const itemId = parseInt(document.getElementById('stockOutItem').value);
        const quantity = parseInt(document.getElementById('stockOutQuantity').value);
        const notes = document.getElementById('stockOutNotes').value.trim();

        if (!itemId || !quantity || quantity <= 0) {
            this.showAlert('Please select an item and enter a valid quantity', 'danger');
            return;
        }

        const item = this.items.find(i => i.id === itemId);
        if (!item) {
            this.showAlert('Item not found', 'danger');
            return;
        }

        if (item.stock < quantity) {
            this.showAlert(`Insufficient stock. Available: ${item.stock} units`, 'danger');
            return;
        }

        item.stock -= quantity;
        this.recordTransaction('OUT', item.code, item.name, quantity, notes);
        this.saveData();
        this.showAlert(`Removed ${quantity} units of ${item.name}`, 'success');
        document.getElementById('stockOutForm').reset();
        this.updateStockOperationSelects();
    }

    // Record transactions
    recordTransaction(type, itemCode, itemName, quantity, notes) {
        const transaction = {
            id: Date.now(),
            type: type,
            itemCode: itemCode,
            itemName: itemName,
            quantity: quantity,
            notes: notes,
            timestamp: new Date().toLocaleString()
        };
        this.transactions.push(transaction);
    }

    // DASHBOARD RENDERING
    renderDashboard() {
        // Update stat cards
        document.getElementById('totalItems').textContent = this.items.length;
        
        const totalValue = this.items.reduce((sum, item) => sum + (item.stock * item.costPrice), 0);
        document.getElementById('totalValue').textContent = '$' + totalValue.toFixed(2);

        const lowStockItems = this.items.filter(item => item.stock <= item.reorderLevel);
        document.getElementById('lowStockCount').textContent = lowStockItems.length;

        const categories = new Set(this.items.map(item => item.category));
        document.getElementById('categoryCount').textContent = categories.size;

        // Update alert badge
        document.getElementById('alertCount').textContent = lowStockItems.length;

        // Render recent transactions
        this.renderRecentTransactions();

        // Render low stock alerts
        this.renderLowStockAlerts();
    }

    renderRecentTransactions() {
        const container = document.getElementById('recentTransactions');
        const recent = this.transactions.slice(-5).reverse();

        if (recent.length === 0) {
            container.innerHTML = '<p class="text-muted">No transactions yet</p>';
            return;
        }

        container.innerHTML = recent.map(trans => `
            <div class="transaction-item">
                <div class="transaction-content">
                    <div class="transaction-title">
                        <i class="fas fa-${trans.type === 'IN' ? 'arrow-up text-success' : 'arrow-down text-danger'}"></i>
                        ${trans.itemName} (${trans.itemCode})
                    </div>
                    <div class="transaction-meta">
                        ${trans.type === 'IN' ? 'Stock In' : 'Stock Out'}: <strong>${trans.quantity} units</strong> | ${trans.timestamp}
                        ${trans.notes ? `<br><small>${trans.notes}</small>` : ''}
                    </div>
                </div>
            </div>
        `).join('');
    }

    renderLowStockAlerts() {
        const container = document.getElementById('lowStockAlerts');
        const lowStock = this.items.filter(item => item.stock <= item.reorderLevel);

        if (lowStock.length === 0) {
            container.innerHTML = '<p class="text-muted">No low stock items</p>';
            return;
        }

        container.innerHTML = lowStock.map(item => `
            <div class="alert-item">
                <div class="alert-content">
                    <div class="alert-title">
                        <i class="fas fa-exclamation-circle"></i> ${item.name}
                    </div>
                    <div class="alert-meta">
                        Item Code: <strong>${item.code}</strong> | Stock: <strong>${item.stock}</strong> / Reorder: <strong>${item.reorderLevel}</strong>
                    </div>
                </div>
            </div>
        `).join('');
    }

    // ITEMS TABLE RENDERING
    renderItemsTable() {
        const items = this.getFilteredItems();
        const tbody = document.getElementById('itemsTableBody');

        if (items.length === 0) {
            tbody.innerHTML = '<tr><td colspan="9" class="text-center text-muted">No items found</td></tr>';
            return;
        }

        tbody.innerHTML = items.map(item => {
            const isLowStock = item.stock <= item.reorderLevel;
            const status = isLowStock 
                ? '<span class="status-badge status-danger"><i class="fas fa-exclamation-circle"></i> Low Stock</span>'
                : '<span class="status-badge status-ok"><i class="fas fa-check-circle"></i> OK</span>';

            return `
                <tr>
                    <td><strong>${item.code}</strong></td>
                    <td>${item.name}</td>
                    <td>${item.category}</td>
                    <td>$${item.costPrice.toFixed(2)}</td>
                    <td>$${item.sellingPrice.toFixed(2)}</td>
                    <td><strong>${item.stock}</strong></td>
                    <td>${item.reorderLevel}</td>
                    <td>${status}</td>
                    <td>
                        <div class="action-buttons">
                            <button class="btn btn-sm btn-primary" onclick="app.openEditModal(${item.id})">
                                <i class="fas fa-edit"></i> Edit
                            </button>
                            <button class="btn btn-sm btn-danger" onclick="app.deleteItem(${item.id})">
                                <i class="fas fa-trash"></i> Delete
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');
    }

    // FILTERING
    getFilteredItems() {
        let filtered = this.items;

        const searchTerm = document.getElementById('searchInput').value.toLowerCase();
        if (searchTerm) {
            filtered = filtered.filter(item => 
                item.code.toLowerCase().includes(searchTerm) ||
                item.name.toLowerCase().includes(searchTerm)
            );
        }

        const categoryFilter = document.getElementById('categoryFilter').value;
        if (categoryFilter) {
            filtered = filtered.filter(item => item.category === categoryFilter);
        }

        return filtered;
    }

    filterItems() {
        this.renderItemsTable();
    }

    clearFilters() {
        document.getElementById('searchInput').value = '';
        document.getElementById('categoryFilter').value = '';
        this.renderItemsTable();
    }

    // DELETE ITEM
    deleteItem(itemId) {
        if (confirm('Are you sure you want to delete this item?')) {
            this.items = this.items.filter(item => item.id !== itemId);
            this.saveData();
            this.showAlert('Item deleted successfully', 'success');
            this.renderItemsTable();
            this.renderDashboard();
            this.updateStockOperationSelects();
        }
    }

    // ALERTS PAGE
    renderAlertsPage() {
        const container = document.getElementById('allAlerts');
        const lowStock = this.items.filter(item => item.stock <= item.reorderLevel);

        if (lowStock.length === 0) {
            container.innerHTML = '<p class="text-muted">No low stock items</p>';
            return;
        }

        container.innerHTML = lowStock.map(item => `
            <div class="alert-item">
                <div class="alert-content">
                    <div class="alert-title">
                        <i class="fas fa-exclamation-circle"></i> ${item.name}
                    </div>
                    <div class="alert-meta">
                        <p><strong>Item Code:</strong> ${item.code}</p>
                        <p><strong>Current Stock:</strong> ${item.stock} units</p>
                        <p><strong>Reorder Level:</strong> ${item.reorderLevel} units</p>
                        <p><strong>Cost Price:</strong> $${item.costPrice.toFixed(2)}</p>
                        <p><strong>Category:</strong> ${item.category}</p>
                    </div>
                </div>
            </div>
        `).join('');
    }

    // UTILITY FUNCTIONS
    loadCategoriesDropdown() {
        const categories = [...new Set(this.items.map(item => item.category))];
        const categoryFilter = document.getElementById('categoryFilter');
        const categoryDatalist = document.getElementById('categories');

        categoryDatalist.innerHTML = categories.map(cat => `<option value="${cat}">`).join('');
        
        // Update filter dropdown
        const currentValue = categoryFilter.value;
        categoryFilter.innerHTML = '<option value="">All Categories</option>' + 
            categories.map(cat => `<option value="${cat}">${cat}</option>`).join('');
        categoryFilter.value = currentValue;
    }

    updateStockOperationSelects() {
        const stockInSelect = document.getElementById('stockInItem');
        const stockOutSelect = document.getElementById('stockOutItem');
        
        const options = this.items.map(item => 
            `<option value="${item.id}">${item.code} - ${item.name}</option>`
        ).join('');

        stockInSelect.innerHTML = '<option value="">Choose an item...</option>' + options;
        stockOutSelect.innerHTML = '<option value="">Choose an item...</option>' + options;
    }

    showAlert(message, type = 'info') {
        const alertDiv = document.createElement('div');
        alertDiv.className = `alert alert-${type} alert-dismissible fade show`;
        alertDiv.innerHTML = `
            ${message}
            <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
        `;

        // Insert after navbar
        const navbar = document.querySelector('.navbar');
        navbar.parentNode.insertBefore(alertDiv, navbar.nextSibling);

        // Auto remove after 5 seconds
        setTimeout(() => alertDiv.remove(), 5000);
    }

    saveData() {
        localStorage.setItem('items', JSON.stringify(this.items));
        localStorage.setItem('transactions', JSON.stringify(this.transactions));
    }

    openEditModal(itemId) {
        this.showAlert('Edit feature coming soon!', 'info');
    }
}

// Initialize app when DOM is ready
let app;
document.addEventListener('DOMContentLoaded', () => {
    app = new InventoryApp();
});
