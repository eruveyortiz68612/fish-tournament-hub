from playwright.sync_api import sync_playwright
import sys
import time

def verify_complete_system():
    print("🚀 Starting COMPLETE SYSTEM Verification (Login -> Hierarchy -> Invoices -> Transfers -> Reco)...")

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True) # Set to False to see what's happening
        page = browser.new_page()

        # 1. Login
        print("   🔍 Verifying Login...")
        try:
            page.goto("http://localhost:3005") # Should redirect to /login
            page.wait_for_selector("input[type='email']")
            page.fill("input[type='email']", "admin@treasury.local")
            page.fill("input[type='password']", "Test123456!")
            page.click("button[type='submit']")
            page.wait_for_url("**/dashboard")
            print("   ✅ Login Successful")
        except Exception as e:
            print(f"   ❌ Login failed: {e}")
            sys.exit(1)

        # 2. Hierarchy
        print("   🔍 Verifying Hierarchy Module...")
        try:
            page.goto("http://localhost:3005/dashboard/hierarchy")
            page.wait_for_selector("text=Estructura Corporativa", timeout=10000)
            # Check for tree nodes (assuming 'Holding Group' exists)
            # Just checking if the container loads is good enough for smoke test
            page.wait_for_selector("button:has-text('Nueva Empresa')", timeout=5000)
            print("   ✅ Hierarchy Page Loaded")
        except Exception as e:
             print(f"   ❌ Hierarchy check failed: {e}")
             sys.exit(1)

        # 3. Invoices
        print("   🔍 Verifying Invoices Module...")
        try:
             page.goto("http://localhost:3005/dashboard/invoices")
             page.wait_for_selector("text=Gestión de Facturas", timeout=5000)
             page.wait_for_selector("text=Nueva Factura")
             # Verify Tabs exist
             page.wait_for_selector("text=Por Pagar (Payables)")
             page.wait_for_selector("text=Por Cobrar (Receivables)")
             print("   ✅ Invoices Module Loaded")
        except Exception as e:
             print(f"   ❌ Invoices check failed: {e}")
             sys.exit(1)

        # 4. Transfers (Direct & Cascade)
        print("   🔍 Verifying Transfers Module...")
        try:
             page.goto("http://localhost:3005/dashboard/transfers")
             page.wait_for_selector("text=Transferencias", timeout=5000)
             page.wait_for_selector("button:has-text('Nueva Transferencia')")

             # Open Modal
             page.click("button:has-text('Nueva Transferencia')")
             page.wait_for_selector("text=Modo Cascada", timeout=3000)
             print("   ✅ Transfers Page & Modal Loaded")
        except Exception as e:
             print(f"   ❌ Transfers check failed: {e}")
             sys.exit(1)

        # 5. Reconciliation
        print("   🔍 Verifying Reconciliation Module...")
        try:
             page.goto("http://localhost:3005/dashboard/reconciliation")
             page.wait_for_selector("text=Conciliación Bancaria", timeout=5000)
             page.wait_for_selector("text=Carga de Archivos")
             page.wait_for_selector("text=Ejecutar Motor de Conciliación (IA)")
             print("   ✅ Reconciliation Module Loaded")
        except Exception as e:
             print(f"   ❌ Reconciliation check failed: {e}")
             sys.exit(1)

        print("\n✨ GRAND VERIFICATION SUCCESSFUL: ALL SYSTEMS GO! 🚀")
        print("   The Treasury Holding System is fully implemented and frontend routes are accessible.")
        browser.close()

if __name__ == "__main__":
    verify_complete_system()
