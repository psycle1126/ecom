import streamlit as st

from chatbot.zapspro_chat import zapspro_staff_inbox

st.set_page_config(page_title="닥터잡스 어드민", layout="wide", initial_sidebar_state="collapsed")
zapspro_staff_inbox()
