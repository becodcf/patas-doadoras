"""Fluxo completo da demo no navegador.
Uso: pip install playwright; cd web && npm run build:demo && npm run preview; python test/e2e-demo.py [pasta das capturas]"""
import sys, tempfile
from datetime import date
from pathlib import Path
from playwright.sync_api import sync_playwright

B = 'http://localhost:4173'
OUT = Path(sys.argv[1] if len(sys.argv) > 1 else tempfile.mkdtemp()); OUT.mkdir(exist_ok=True)
CLINICA, ADMIN, ANA = (f'a0000000-0000-4000-8000-0000000000{n}' for n in ('11', '99', '01'))

with sync_playwright() as p:
    br = p.chromium.launch(channel='chrome')
    pg = br.new_context(viewport={'width': 1280, 'height': 860}).new_page()
    pg.set_default_timeout(60000)
    erros, larg = [], []
    pg.on('console', lambda m: erros.append(m.text) if m.type == 'error' else None)
    pg.on('pageerror', lambda e: erros.append('PAGEERR ' + str(e)))
    def foto(nome):
        pg.wait_for_timeout(700)
        pg.screenshot(path=str(OUT / f'{nome}.png'), full_page=True)
        if pg.evaluate('document.documentElement.scrollWidth > innerWidth'): larg.append(nome)
    def como(uid, espera):
        pg.evaluate("u => localStorage.setItem('patas-demo-usuario', u)", uid)
        pg.goto(B + '/entrar'); pg.wait_for_selector(espera)

    # página inicial: teste de requisitos leva as respostas para o cadastro
    pg.goto(B); pg.wait_for_selector('h1'); pg.wait_for_timeout(2500); foto('1-inicio')
    for c in pg.locator('.teste input').all(): c.check()
    pg.wait_for_selector('text=Seu pet pode entrar na reserva'); foto('1-inicio-teste')
    pg.click('.resultado a'); pg.wait_for_selector('text=Vamos cadastrar seu pet'); foto('2-email')
    pg.fill('#email', 'nova@exemplo.com'); pg.keyboard.press('Enter')
    pg.wait_for_selector('text=Como a clínica fala com você?'); foto('3-dados')
    pg.fill('#tn', 'Nova Tutora'); pg.fill('#tt', '51999990000'); pg.fill('#tb', 'Petrópolis'); pg.check('#tw'); pg.check('#tl')
    pg.click('text=Continuar para o pet'); pg.wait_for_selector('text=Conte sobre o seu pet')
    assert pg.is_checked('#c1') and pg.is_checked('#c2') and pg.is_checked('#c4'), 'respostas do teste não chegaram ao cadastro'
    pg.wait_for_selector('.pv'); foto('4-pet')
    pg.fill('#pn', 'Bidu'); pg.fill('#pd', f'{date.today().year - 4}-01-10'); pg.fill('#pp', '31')
    pg.wait_for_selector('text=Bidu entra direto na reserva'); pg.click('button:has-text("Cadastrar pet")')
    pg.wait_for_selector('h3:has-text("Bidu")'); assert pg.is_checked('#zap'); foto('5-meus-pets'); print('cadastro ok')

    como(ANA, 'h3:has-text("Thor")'); foto('5-tutora-ana')

    # convite sem login
    pg.goto(B + '/c/demobruce-critico'); pg.wait_for_selector('text=pode ajudar agora?'); foto('6-convite')
    pg.click('text=Posso ir'); pg.wait_for_selector('text=Avisar a clínica'); foto('6-convite-aceito'); print('convite ok')

    # clínica: chegada, triagem, coleta e novo chamado
    como(CLINICA, 'text=Chamados ('); foto('7-clinica-chamados')
    pg.click('button:text-is("Chegou")'); pg.click('text=Registrar triagem'); pg.fill('input[id^=ht]', '45')
    pg.select_option('select[id^=tp]', index=1); pg.click('text=Salvar triagem'); pg.click('text=Registrar coleta')
    pg.wait_for_selector('text=Doação registrada'); print('doação ok')
    pg.click('.tabs >> text=Buscar doadores'); pg.click('form >> text=Buscar doadores')
    pg.locator('table input[type=checkbox]').first.check(); pg.fill('#cs', 'Cão atropelado, precisa de sangue total.'); foto('8-clinica-busca')
    pg.click('text=Chamar 1 tutor'); pg.wait_for_selector('text=Aguardando tutor')
    zap = pg.locator('a:has-text("Chamar no WhatsApp")').first.get_attribute('href'); assert 'wa.me/55' in zap and '%2Fc%2F' in zap, zap
    foto('8-clinica-whatsapp'); print('chamado ok')

    pg.click('.tabs >> text=Buscar doadores'); pg.select_option('#rq', 'marcada'); pg.click('form >> text=Buscar doadores')
    pg.locator('table input[type=checkbox]').first.check(); pg.select_option('#cm', 'ESTOQUE')
    pg.fill('#ca', f'{date.today().year + 1}-03-10T10:00'); foto('8-clinica-estoque')
    pg.click('text=Chamar 1 tutor'); pg.wait_for_selector('.b:text-is("Estoque")'); print('estoque ok')

    como(ADMIN, 'text=Aguardando aprovação'); foto('9-curadoria')
    pg.click('text=Cadastrar clínica'); pg.wait_for_selector('.tipos'); foto('9-nova-parceira'); pg.click('text=Cancelar')
    pg.click('text=Critérios de doação'); pg.fill('#cfgpeso_min_cao', '26'); pg.click('text=Salvar critérios'); pg.wait_for_selector('text=Critérios salvos'); foto('9-criterios')
    pg.click('.tabs >> text=Histórico'); foto('9-historico'); print('curadoria ok')

    # celular
    pg.set_viewport_size({'width': 390, 'height': 800})
    for nome, aba in (('historico', 'historico'), ('clinicas', 'clinicas')): pg.goto(f'{B}/admin?aba={aba}'); pg.wait_for_selector('.tabs'); foto('m-admin-' + nome)
    como(CLINICA, '.tabs'); foto('m-clinica')
    pg.click('.tabs >> text=Buscar doadores'); pg.click('form >> text=Buscar doadores'); pg.wait_for_selector('table'); foto('m-busca')
    como(ANA, 'h3:has-text("Thor")'); foto('m-tutora')
    pg.evaluate("localStorage.removeItem('patas-demo-usuario')"); pg.goto(B); pg.wait_for_selector('h1'); pg.wait_for_timeout(2500); foto('m-inicio')
    pg.click('summary:has-text("Demonstração")'); pg.screenshot(path=str(OUT / 'm-demo.png'))
    br.close()
print('rolagem horizontal:', larg or 'nenhuma'); print('erros de console:', erros or 'nenhum'); print('capturas em', OUT)
sys.exit(bool(larg or erros))
