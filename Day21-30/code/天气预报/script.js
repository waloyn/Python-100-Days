// 天气预报应用主脚本
class WeatherApp {
    constructor() {
        this.currentCity = '北京';
        this.currentTheme = localStorage.getItem('weatherTheme') || 'light';
        this.init();
    }

    // 初始化应用
    init() {
        this.setupEventListeners();
        this.applyTheme(this.currentTheme);
        this.updateDateTime();
        this.loadWeatherData();
        
        // 每分钟更新时间
        setInterval(() => this.updateDateTime(), 60000);
    }

    // 设置事件监听器
    setupEventListeners() {
        // 搜索按钮
        document.getElementById('searchBtn').addEventListener('click', () => {
            const cityInput = document.getElementById('cityInput');
            if (cityInput.value.trim()) {
                this.currentCity = cityInput.value.trim();
                this.loadWeatherData();
            }
        });

        // 回车键搜索
        document.getElementById('cityInput').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                document.getElementById('searchBtn').click();
            }
        });

        // 地理定位按钮
        document.getElementById('locationBtn').addEventListener('click', () => {
            this.getCurrentLocation();
        });

        // 主题切换按钮
        document.getElementById('themeToggle').addEventListener('click', () => {
            this.toggleTheme();
        });

        // 重试按钮
        document.getElementById('retryBtn').addEventListener('click', () => {
            this.loadWeatherData();
        });
    }

    // 更新日期时间
    updateDateTime() {
        const now = new Date();
        const options = {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            weekday: 'long',
            hour: '2-digit',
            minute: '2-digit'
        };
        const dateTimeStr = now.toLocaleDateString('zh-CN', options);
        document.getElementById('currentDateTime').textContent = dateTimeStr;
    }

    // 获取当前位置
    getCurrentLocation() {
        if (navigator.geolocation) {
            this.showLoading(true);
            navigator.geolocation.getCurrentPosition(
                async (position) => {
                    const { latitude, longitude } = position.coords;
                    await this.loadWeatherByCoords(latitude, longitude);
                },
                (error) => {
                    this.showError('无法获取位置信息，请手动输入城市名称');
                    this.showLoading(false);
                }
            );
        } else {
            this.showError('您的浏览器不支持地理定位');
        }
    }

    // 根据坐标加载天气数据
    async loadWeatherByCoords(lat, lon) {
        try {
            this.showLoading(true);
            this.hideError();
            
            // 使用反向地理编码获取城市名称
            const cityResponse = await fetch(
                `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&accept-language=zh-CN`
            );
            const cityData = await cityResponse.json();
            this.currentCity = cityData.address?.city || cityData.address?.town || '当前位置';
            
            // 获取天气数据
            await this.fetchWeatherData(lat, lon);
        } catch (error) {
            this.showError('获取位置天气信息失败');
            this.showLoading(false);
        }
    }

    // 加载天气数据
    async loadWeatherData() {
        try {
            this.showLoading(true);
            this.hideError();
            
            // 获取城市坐标
            const coords = await this.getCityCoordinates(this.currentCity);
            if (coords) {
                await this.fetchWeatherData(coords.lat, coords.lon);
            } else {
                throw new Error('无法找到该城市');
            }
        } catch (error) {
            this.showError(`获取 "${this.currentCity}" 的天气数据失败，请检查城市名称是否正确`);
            this.showLoading(false);
        }
    }

    // 获取城市坐标
    async getCityCoordinates(city) {
        try {
            const response = await fetch(
                `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(city)}&limit=1&accept-language=zh-CN`
            );
            const data = await response.json();
            if (data && data.length > 0) {
                return {
                    lat: parseFloat(data[0].lat),
                    lon: parseFloat(data[0].lon)
                };
            }
            return null;
        } catch (error) {
            console.error('获取城市坐标失败:', error);
            return null;
        }
    }

    // 获取天气数据
    async fetchWeatherData(lat, lon) {
        try {
            // 使用 Open-Meteo API 获取天气数据
            const response = await fetch(
                `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,relativehumidity_2m,pressure_msl,windspeed_10m,visibility,weathercode&daily=weathercode,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=7`
            );
            
            if (!response.ok) {
                throw new Error('天气API请求失败');
            }
            
            const data = await response.json();
            this.updateWeatherDisplay(data);
            this.showLoading(false);
        } catch (error) {
            console.error('获取天气数据失败:', error);
            throw error;
        }
    }

    // 更新天气显示
    updateWeatherDisplay(data) {
        // 更新城市名称
        document.getElementById('cityName').textContent = this.currentCity;
        
        // 更新当前天气
        const current = data.current;
        document.getElementById('currentTemp').textContent = `${Math.round(current.temperature_2m)}°`;
        document.getElementById('feelsLike').textContent = `${Math.round(current.apparent_temperature)}°`;
        document.getElementById('windSpeed').textContent = `${current.windspeed_10m} m/s`;
        document.getElementById('humidity').textContent = `${current.relativehumidity_2m}%`;
        document.getElementById('pressure').textContent = `${current.pressure_msl} hPa`;
        document.getElementById('visibility').textContent = `${(current.visibility / 1000).toFixed(1)} km`;
        
        // 更新天气描述和图标
        const weatherCode = current.weathercode;
        const weatherInfo = this.getWeatherInfo(weatherCode);
        document.getElementById('weatherDesc').textContent = weatherInfo.description;
        this.updateWeatherIcon('weatherIcon', weatherCode);
        
        // 更新7天预报
        this.updateForecast(data.daily);
    }

    // 更新7天预报
    updateForecast(daily) {
        const container = document.getElementById('forecastContainer');
        container.innerHTML = '';
        
        const today = new Date();
        
        for (let i = 0; i < 7; i++) {
            const date = new Date(today);
            date.setDate(today.getDate() + i);
            
            const card = document.createElement('div');
            card.className = 'forecast-card';
            
            const dateStr = i === 0 ? '今天' : 
                          i === 1 ? '明天' : 
                          date.toLocaleDateString('zh-CN', { weekday: 'short', month: 'numeric', day: 'numeric' });
            
            const weatherInfo = this.getWeatherInfo(daily.weathercode[i]);
            const rainProb = daily.precipitation_probability_max[i];
            
            card.innerHTML = `
                <div class="forecast-date">${dateStr}</div>
                <div class="forecast-icon">
                    <i class="${this.getWeatherIconClass(daily.weathercode[i])}"></i>
                </div>
                <div class="forecast-temps">
                    <span class="temp-high">${Math.round(daily.temperature_2m_max[i])}°</span>
                    <span class="temp-low">${Math.round(daily.temperature_2m_min[i])}°</span>
                </div>
                <div class="rain-probability">
                    <i class="fas fa-droplet"></i>
                    <span>${rainProb}%</span>
                </div>
            `;
            
            container.appendChild(card);
        }
    }

    // 获取天气信息
    getWeatherInfo(code) {
        const weatherCodes = {
            0: { description: '晴朗', icon: 'sun' },
            1: { description: '主要晴朗', icon: 'cloud-sun' },
            2: { description: '部分多云', icon: 'cloud-sun' },
            3: { description: '阴天', icon: 'cloud' },
            45: { description: '雾', icon: 'smog' },
            48: { description: '雾凇', icon: 'smog' },
            51: { description: '小毛毛雨', icon: 'cloud-rain' },
            53: { description: '毛毛雨', icon: 'cloud-rain' },
            55: { description: '大毛毛雨', icon: 'cloud-showers-heavy' },
            56: { description: '冰冻毛毛雨', icon: 'cloud-meatball' },
            57: { description: '大冰冻毛毛雨', icon: 'cloud-meatball' },
            61: { description: '小雨', icon: 'cloud-rain' },
            63: { description: '中雨', icon: 'cloud-showers-heavy' },
            65: { description: '大雨', icon: 'cloud-showers-heavy' },
            66: { description: '冰冻小雨', icon: 'cloud-meatball' },
            67: { description: '冰冻大雨', icon: 'cloud-meatball' },
            71: { description: '小雪', icon: 'snowflake' },
            73: { description: '中雪', icon: 'snowflake' },
            75: { description: '大雪', icon: 'snowflake' },
            77: { description: '雪粒', icon: 'snowflake' },
            80: { description: '小阵雨', icon: 'cloud-rain' },
            81: { description: '中阵雨', icon: 'cloud-showers-heavy' },
            82: { description: '大阵雨', icon: 'cloud-showers-heavy' },
            85: { description: '小阵雪', icon: 'snowflake' },
            86: { description: '大阵雪', icon: 'snowflake' },
            95: { description: '雷暴', icon: 'bolt' },
            96: { description: '小冰雹雷暴', icon: 'cloud-bolt' },
            99: { description: '大冰雹雷暴', icon: 'cloud-bolt' }
        };
        
        return weatherCodes[code] || { description: '未知', icon: 'question' };
    }

    // 获取天气图标类
    getWeatherIconClass(code) {
        const weatherInfo = this.getWeatherInfo(code);
        return `fas fa-${weatherInfo.icon}`;
    }

    // 更新天气图标
    updateWeatherIcon(elementId, code) {
        const icon = document.getElementById(elementId);
        icon.className = `${this.getWeatherIconClass(code)} weather-icon`;
    }

    // 切换主题
    toggleTheme() {
        const newTheme = this.currentTheme === 'light' ? 'dark' : 'light';
        this.applyTheme(newTheme);
        this.currentTheme = newTheme;
        localStorage.setItem('weatherTheme', newTheme);
        
        // 更新主题按钮图标
        const themeIcon = document.querySelector('#themeToggle i');
        themeIcon.className = newTheme === 'light' ? 'fas fa-moon' : 'fas fa-sun';
    }

    // 应用主题
    applyTheme(theme) {
        document.documentElement.setAttribute('data-theme', theme);
        
        // 更新主题按钮图标
        const themeIcon = document.querySelector('#themeToggle i');
        themeIcon.className = theme === 'light' ? 'fas fa-moon' : 'fas fa-sun';
    }

    // 显示加载状态
    showLoading(show) {
        const loading = document.getElementById('loading');
        loading.style.display = show ? 'block' : 'none';
    }

    // 显示错误信息
    showError(message) {
        const errorMessage = document.getElementById('errorMessage');
        const errorText = document.getElementById('errorText');
        errorText.textContent = message;
        errorMessage.style.display = 'block';
    }

    // 隐藏错误信息
    hideError() {
        const errorMessage = document.getElementById('errorMessage');
        errorMessage.style.display = 'none';
    }
}

// 页面加载完成后初始化应用
document.addEventListener('DOMContentLoaded', () => {
    new WeatherApp();
});

// 添加一些实用工具函数
const utils = {
    // 格式化温度
    formatTemp(temp) {
        return `${Math.round(temp)}°`;
    },
    
    // 格式化风速
    formatWindSpeed(speed) {
        return `${speed} m/s`;
    },
    
    // 格式化湿度
    formatHumidity(humidity) {
        return `${humidity}%`;
    },
    
    // 格式化气压
    formatPressure(pressure) {
        return `${pressure} hPa`;
    },
    
    // 格式化能见度
    formatVisibility(visibility) {
        return `${(visibility / 1000).toFixed(1)} km`;
    },
    
    // 获取本地存储的城市
    getSavedCity() {
        return localStorage.getItem('weatherCity') || '北京';
    },
    
    // 保存城市到本地存储
    saveCity(city) {
        localStorage.setItem('weatherCity', city);
    }
};