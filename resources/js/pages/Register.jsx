import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import axios from 'axios';

const Register = () => {
    const [firstname, setFirstname] = useState('');
    const [lastname, setLastname] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [passwordConfirmation, setPasswordConfirmation] = useState('');
    const [agree, setAgree] = useState(true);
    const [error, setError] = useState(null);
    const [validationErrors, setValidationErrors] = useState({});
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError(null);
        setValidationErrors({});

        if (!agree) {
            setError('You must agree to the terms & conditions.');
            return;
        }

        setLoading(true);

        try {
            const response = await axios.post('/api/register', {
                firstname,
                lastname,
                email,
                password,
                password_confirmation: passwordConfirmation
            });
            const data = response.data;

            if (data.status === 'success') {
                const token = data.data.access_token;
                const user = data.data.user;

                localStorage.setItem('token', token);
                localStorage.setItem('user', JSON.stringify(user));

                axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
                navigate('/feed');
            } else {
                setError(data.message || 'Registration failed.');
            }
        } catch (err) {
            if (err.response && err.response.status === 422) {
                setValidationErrors(err.response.data.errors || {});
            } else {
                setError('An unexpected error occurred. Please try again.');
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <section className="_social_registration_wrapper _layout_main_wrapper">
            <div className="_shape_one">
                <img src="/assets/images/shape1.svg" alt="" className="_shape_img" />
                <img src="/assets/images/dark_shape.svg" alt="" className="_dark_shape" />
            </div>
            <div className="_shape_two">
                <img src="/assets/images/shape2.svg" alt="" className="_shape_img" />
                <img src="/assets/images/dark_shape1.svg" alt="" className="_dark_shape _dark_shape_opacity" />
            </div>
            <div className="_shape_three">
                <img src="/assets/images/shape3.svg" alt="" className="_shape_img" />
                <img src="/assets/images/dark_shape2.svg" alt="" className="_dark_shape _dark_shape_opacity" />
            </div>
            <div className="_social_registration_wrap">
                <div className="container">
                    <div className="row align-items-center">
                        <div className="col-xl-8 col-lg-8 col-md-12 col-sm-12">
                            <div className="_social_registration_right">
                                <div className="_social_registration_right_image">
                                    <img src="/assets/images/registration.png" alt="Image" />
                                </div>
                                <div className="_social_registration_right_image_dark">
                                    <img src="/assets/images/registration1.png" alt="Image" />
                                </div>
                            </div>
                        </div>
                        <div className="col-xl-4 col-lg-4 col-md-12 col-sm-12">
                            <div className="_social_registration_content">
                                <div className="_social_registration_right_logo _mar_b28">
                                    <img src="/assets/images/logo.svg" alt="Image" className="_right_logo" />
                                </div>
                                <p className="_social_registration_content_para _mar_b8">Get Started Now</p>
                                <h4 className="_social_registration_content_title _titl4 _mar_b50">Registration</h4>
                                <button type="button" className="_social_registration_content_btn _mar_b40">
                                    <img src="/assets/images/google.svg" alt="Image" className="_google_img" /> <span>Register with google</span>
                                </button>
                                <div className="_social_registration_content_bottom_txt _mar_b40"> <span>Or</span>
                                </div>

                                {error && (
                                    <div className="alert alert-danger" role="alert">
                                        {error}
                                    </div>
                                )}

                                <form className="_social_registration_form" onSubmit={handleSubmit}>
                                    <div className="row">
                                        <div className="col-xl-12 col-lg-12 col-md-12 col-sm-12">
                                            <div className="_social_registration_form_input _mar_b14">
                                                <label className="_social_registration_label _mar_b8">First Name</label>
                                                <input 
                                                    type="text" 
                                                    className={`form-control _social_registration_input ${validationErrors.firstname ? 'is-invalid' : ''}`}
                                                    value={firstname}
                                                    onChange={(e) => setFirstname(e.target.value)}
                                                    required
                                                />
                                                {validationErrors.firstname && (
                                                    <div className="invalid-feedback">{validationErrors.firstname[0]}</div>
                                                )}
                                            </div>
                                        </div>
                                        <div className="col-xl-12 col-lg-12 col-md-12 col-sm-12">
                                            <div className="_social_registration_form_input _mar_b14">
                                                <label className="_social_registration_label _mar_b8">Last Name</label>
                                                <input 
                                                    type="text" 
                                                    className={`form-control _social_registration_input ${validationErrors.lastname ? 'is-invalid' : ''}`}
                                                    value={lastname}
                                                    onChange={(e) => setLastname(e.target.value)}
                                                    required
                                                />
                                                {validationErrors.lastname && (
                                                    <div className="invalid-feedback">{validationErrors.lastname[0]}</div>
                                                )}
                                            </div>
                                        </div>
                                        <div className="col-xl-12 col-lg-12 col-md-12 col-sm-12">
                                            <div className="_social_registration_form_input _mar_b14">
                                                <label className="_social_registration_label _mar_b8">Email</label>
                                                <input 
                                                    type="email" 
                                                    className={`form-control _social_registration_input ${validationErrors.email ? 'is-invalid' : ''}`}
                                                    value={email}
                                                    onChange={(e) => setEmail(e.target.value)}
                                                    required
                                                />
                                                {validationErrors.email && (
                                                    <div className="invalid-feedback">{validationErrors.email[0]}</div>
                                                )}
                                            </div>
                                        </div>
                                        <div className="col-xl-12 col-lg-12 col-md-12 col-sm-12">
                                            <div className="_social_registration_form_input _mar_b14">
                                                <label className="_social_registration_label _mar_b8">Password</label>
                                                <input 
                                                    type="password" 
                                                    className={`form-control _social_registration_input ${validationErrors.password ? 'is-invalid' : ''}`}
                                                    value={password}
                                                    onChange={(e) => setPassword(e.target.value)}
                                                    required
                                                />
                                                {validationErrors.password && (
                                                    <div className="invalid-feedback">{validationErrors.password[0]}</div>
                                                )}
                                            </div>
                                        </div>
                                        <div className="col-xl-12 col-lg-12 col-md-12 col-sm-12">
                                            <div className="_social_registration_form_input _mar_b14">
                                                <label className="_social_registration_label _mar_b8">Repeat Password</label>
                                                <input 
                                                    type="password" 
                                                    className={`form-control _social_registration_input ${validationErrors.password_confirmation ? 'is-invalid' : ''}`}
                                                    value={passwordConfirmation}
                                                    onChange={(e) => setPasswordConfirmation(e.target.value)}
                                                    required
                                                />
                                                {validationErrors.password_confirmation && (
                                                    <div className="invalid-feedback">{validationErrors.password_confirmation[0]}</div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="row">
                                        <div className="col-lg-12 col-xl-12 col-md-12 col-sm-12">
                                            <div className="form-check _social_registration_form_check">
                                                <input 
                                                    className="form-check-input _social_registration_form_check_input"
                                                    type="checkbox" 
                                                    id="termsCheck"
                                                    checked={agree}
                                                    onChange={(e) => setAgree(e.target.checked)}
                                                />
                                                <label className="form-check-label _social_registration_form_check_label" htmlFor="termsCheck">
                                                    I agree to terms & conditions
                                                </label>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="row">
                                        <div className="col-lg-12 col-md-12 col-xl-12 col-sm-12">
                                            <div className="_social_registration_form_btn _mar_t40 _mar_b60">
                                                <button type="submit" className="_social_registration_form_btn_link _btn1" disabled={loading}>
                                                    {loading ? 'Creating...' : 'Register now'}
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </form>
                                <div className="row">
                                    <div className="col-xl-12 col-lg-12 col-md-12 col-sm-12">
                                        <div className="_social_registration_bottom_txt">
                                            <p className="_social_registration_bottom_txt_para">Already have an account? <Link to="/login">Login here</Link>
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
};

export default Register;
