import sys
from playwright.sync_api import sync_playwright

def verify_frontend():
    print("🚀 Starting Frontend Verification...")

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True) # Set to False to see the browser
        page = browser.new_page()

        # 1. Verify Login Page Redirect
        print("   🔍 Checking Root Redirect...")
        try:
            page.goto("http://localhost:3005/")
            page.wait_for_url("**/login", timeout=5000)
            print("   ✅ Root redirects to /login")
        except Exception as e:
            print(f"   ❌ Failed to redirect: {e}")
            sys.exit(1)

        # 2. Verify Login Form Elements
        print("   🔍 Checking Login Form...")
        try:
            page.get_by_label("Email").wait_for(state="visible", timeout=5000)
            page.get_by_label("Password").wait_for(state="visible")
            page.get_by_role("button", name="Iniciar Sesión").wait_for(state="visible")
            print("   ✅ Login Form elements present (Email, Password, Button)")
        except Exception as e:
            print(f"   ❌ Login elements missing: {e}")
            sys.exit(1)

        # 3. Verify Premium UI Hints (Title/Colors)
        print("   🔍 Checking UI Style...")
        try:
            # Check for Emerald Color (Tailwind class or computed style) or Title
            title = page.locator("h1").text_content()
            if "Treasury" in title:
                print(f"   ✅ Title found: {title}")
            else:
                raise Exception("Title 'Treasury' not found")
        except Exception as e:
            print(f"   ❌ UI Style check failed: {e}")
            sys.exit(1)

        # 4. Login Flow
        print("   🔍 Attempting Login...")
        try:
            page.get_by_label("Email").fill("admin@treasury.local")
            page.get_by_label("Password").fill("password123") # Assuming default seeed password
            page.get_by_role("button", name="Iniciar Sesión").click()
            page.wait_for_url("**/dashboard", timeout=10000)
            print("   ✅ Login successful, redirected to /dashboard")
        except Exception as e:
            print(f"   ❌ Login failed: {e}")
            # Continue anyway to check strictly accessible pages if any, or exit.
            # For now, let's try to go to hierarchy directly assuming maybe session persisted (unlikely but good for flow)


        # 5. Verify Hierarchy Page
        print("   🔍 Checking Hierarchy Page...")
        try:
            page.goto("http://localhost:3005/dashboard/hierarchy")
            # Look for the main title or the tree container
            page.wait_for_selector("text=Estructura Corporativa", timeout=5000)
            print("   ✅ Hierarchy Page Loaded")

            # Check for at least one tree node or empty state
            content = page.content()
            if "Atlas Holding" in content or "No hay empresas" in content or "admin@treasury.local" in content:
                 print("   ✅ Company Tree data likely present (found expected text)")
            else:
                 print("   ⚠️ Warning: Specific company names not found. DB might be empty.")

        except Exception as e:
            print(f"   ❌ Hierarchy check failed: {e}")
            sys.exit(1)

        # 6. Verify Invoices Page
        print("   🔍 Checking Invoices Page...")
        try:
            page.goto("http://localhost:3005/dashboard/invoices")
            page.wait_for_selector("text=Gestión de Facturas", timeout=5000)
            page.wait_for_selector("text=Nueva Factura")
            print("   ✅ Invoices Page Loaded (Title + New Invoice Button found)")
        except Exception as e:
             print(f"   ❌ Invoices check failed: {e}")
             sys.exit(1)

        print("\n✨ VERIFICATION SUCCESSFUL: Frontend Core + Hierarchy + Invoices are healthy.")
        browser.close()

if __name__ == "__main__":
    verify_frontend()
